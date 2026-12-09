// Checks for the phone apps' sign-in API (/s/<code>/api/app/v1/...).
// Fictitious data only, on a THROWAWAY database (never the live one), with the
// site running against that same database:
//
//   createdb portal_test && psql portal_test -f db/schema.sql
//   PORTAL_DATABASE_URL=postgres://.../portal_test BETTER_AUTH_SECRET=test-secret-at-least-32-characters-long npx next dev -p 3100
//   PORTAL_DATABASE_URL=postgres://.../portal_test BETTER_AUTH_SECRET=<same> APP_TEST_BASE=http://localhost:3100 npx tsx scripts/test-app-api.ts
//
// The script refuses to run if the database already has schools.
import postgres from "postgres";
import { auth } from "../lib/auth";

const url = process.env.PORTAL_DATABASE_URL!;
const base = process.env.APP_TEST_BASE ?? "http://localhost:3100";
const sql = postgres(url, { max: 1, prepare: false });
let failed = 0;
const check = (name: string, ok: boolean, extra = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${!ok && extra ? ` — ${extra}` : ""}`);
  if (!ok) failed++;
};

async function user(email: string, name: string, password: string) {
  const ctx = await auth().$context;
  const u = await ctx.internalAdapter.createUser({ name, email, emailVerified: true }, { method: "email-password" });
  await ctx.internalAdapter.createAccount({ userId: u.id, providerId: "credential", accountId: u.id, password: await ctx.password.hash(password) });
  return u.id;
}
async function school(slug: string, name: string) {
  const [s] = await sql<{ id: number }[]>`insert into schools (slug, name, school_year) values (${slug}, ${name}, '2026–27') returning id`;
  await sql`insert into school_years (school_id, label, starts_on, ends_on, status, panel_theme)
    values (${s.id}, '2026–27', '2026-08-01', '2027-07-31', 'active', ${sql.json({ shortName: name.split(" ")[0], colors: { ink: "#102A43" } })})`;
  return s.id;
}
async function family(schoolId: number, userId: string, name: string, status: string) {
  await sql`with f as (insert into families (school_id, user_id, name, status) values (${schoolId}, ${userId}, ${name}, ${status}) returning id)
    insert into family_users (family_id, user_id, school_id) select id, ${userId}, ${schoolId} from f`;
}
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7", ...headers }, body: JSON.stringify(body), redirect: "manual" });
const get = (path: string, token?: string) => fetch(`${base}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {}, redirect: "manual" });

async function main() {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from schools`;
  if (n > 0) throw new Error("This database already has schools. Use a throwaway database.");
  const pw = "correct-horse-battery";
  const a = await school("alpha", "Alpha Academy");
  const b = await school("beta", "Beta School");
  await family(a, await user("ok@example.com", "Okafor", pw), "The Okafor family", "approved");
  await family(a, await user("wait@example.com", "Waits", pw), "The Waits family", "pending");
  await family(b, await user("other@example.com", "Other", pw), "The Other family", "approved");
  const staffId = await user("staff@example.com", "Staff", pw);
  await sql`insert into school_staff (school_id, user_id) values (${a}, ${staffId})`;

  let r = await post("/s/alpha/api/app/v1/sign-in", { email: "OK@example.com ", password: pw });
  const j = await r.json();
  check("approved family signs in and gets a token", r.status === 200 && typeof j.token === "string" && j.token.includes("."), JSON.stringify(j));
  const token: string = j.token;
  check("sign-in answers the family name", j.family?.name === "The Okafor family");

  r = await get("/s/alpha/api/app/v1/me", token);
  const me = await r.json();
  check("me with the token: family and school", r.status === 200 && me.family?.name === "The Okafor family" && me.school?.slug === "alpha", JSON.stringify(me));
  check("me: school colours and short name", me.school?.colors?.ink === "#102A43" && me.school?.shortName === "Alpha");
  check("me: private, never cached", (r.headers.get("cache-control") ?? "").includes("no-store"));

  const days = async () => (await sql<{ d: number }[]>`select extract(epoch from expires_at - now()) / 86400 as d from auth_session where token = ${token.split(".")[0]}`)[0]?.d ?? 0;
  let d = await days();
  check("app session lasts 30 days", d > 29.9 && d <= 30, String(d));
  await sql`update auth_session set expires_at = now() + interval '20 days' where token = ${token.split(".")[0]}`;
  await get("/s/alpha/api/app/v1/me", token);
  d = await days();
  check("using the app moves the 30 days forward again", d > 29.9, String(d));
  await sql`update auth_session set expires_at = now() + interval '29 days 12 hours' where token = ${token.split(".")[0]}`;
  await get("/s/alpha/api/app/v1/me", token);
  d = await days();
  check("not extended more than once a day", d < 29.6, String(d));

  r = await get("/s/beta/api/app/v1/me", token);
  check("the same token at another school's address gets nothing (403)", r.status === 403, String(r.status));
  r = await get("/s/alpha/api/app/v1/me");
  check("no token: 401", r.status === 401, String(r.status));
  r = await get("/s/alpha/api/app/v1/me", token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA"));
  check("tampered token: 401", r.status === 401, String(r.status));
  r = await get("/s/alpha/api/app/v1/me", token.split(".")[0]);
  check("unsigned token (without the signature): 401", r.status === 401, String(r.status));
  r = await get("/s/nowhere/api/app/v1/me", token);
  check("a school that does not exist: 404", r.status === 404, String(r.status));

  r = await post("/s/alpha/api/app/v1/sign-in", { email: "wait@example.com", password: pw });
  let e = await r.json();
  check("family waiting for approval: no token, 403 with the reason", r.status === 403 && e.error?.code === "status" && e.error?.status === "pending" && !e.token, JSON.stringify(e));
  r = await post("/s/alpha/api/app/v1/sign-in", { email: "other@example.com", password: pw });
  e = await r.json();
  check("family of another school: no token, 403", r.status === 403 && e.error?.code === "not-family" && !e.token, JSON.stringify(e));
  r = await post("/s/alpha/api/app/v1/sign-in", { email: "staff@example.com", password: pw });
  check("staff account in the family app (version 1): 403", r.status === 403, String(r.status));
  r = await post("/s/alpha/api/app/v1/sign-in", { email: "ok@example.com", password: "wrong-password-123" });
  check("wrong password: 401", r.status === 401, String(r.status));
  r = await fetch(`${base}/s/alpha/api/app/v1/sign-in`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: `email=ok@example.com&password=${pw}`, redirect: "manual" });
  check("a form post (not JSON) is refused: 400", r.status === 400, String(r.status));

  // Family turned off by the school while signed in: the token stops working.
  await sql`update families set status = 'disabled' where name = 'The Okafor family'`;
  r = await get("/s/alpha/api/app/v1/me", token);
  check("family turned off by the school: the existing token gets 403", r.status === 403, String(r.status));
  await sql`update families set status = 'approved' where name = 'The Okafor family'`;

  r = await post("/s/alpha/api/app/v1/sign-out", {}, { authorization: `Bearer ${token}` });
  check("sign-out: 200", r.status === 200, String(r.status));
  r = await get("/s/alpha/api/app/v1/me", token);
  check("after sign-out the token no longer works: 401", r.status === 401, String(r.status));

  // Too many wrong passwords: blocked for 15 minutes.
  for (let i = 0; i < 8; i++) await post("/s/alpha/api/app/v1/sign-in", { email: "brute@example.com", password: "nope-nope-nope" }, { "x-forwarded-for": "198.51.100.9" });
  r = await post("/s/alpha/api/app/v1/sign-in", { email: "brute@example.com", password: "nope-nope-nope" }, { "x-forwarded-for": "198.51.100.9" });
  check("after 8 failures: 429", r.status === 429, String(r.status));

  // A website session (12 hours) used against the app API is never stretched to 30 days.
  const web = await auth().api.signInEmail({ body: { email: "ok@example.com", password: pw }, headers: new Headers({ host: "localhost:3100" }), returnHeaders: true });
  const webToken = web.headers.get("set-auth-token")!;
  r = await get("/s/alpha/api/app/v1/me", webToken);
  const [{ h }] = await sql<{ h: number }[]>`select extract(epoch from expires_at - now()) / 3600 as h from auth_session where token = ${webToken.split(".")[0]}`;
  check("a 12-hour website session is not extended by the app API", r.status === 200 && h <= 12, `${r.status} ${h}`);

  // The website's family pages still answer (the cookie sign-in is untouched).
  r = await get("/s/alpha/family");
  check("website family page still loads", r.status === 200, String(r.status));

  await sql.end();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}
main().catch(async (err) => {
  console.error(err);
  await sql.end();
  process.exit(1);
});
