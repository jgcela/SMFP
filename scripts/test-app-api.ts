// Checks for the phone apps' API (/s/<code>/api/app/v1/...): sign-in and every
// screen of version 1 (families only).
// Fictitious data only, on a THROWAWAY database (never the live one), with the
// site running against that same database:
//
//   createdb portal_test && psql portal_test -f db/schema.sql
//   PORTAL_DATABASE_URL=postgres://.../portal_test BETTER_AUTH_SECRET=test-secret-at-least-32-characters-long STORAGE_LOCAL_DIR=/tmp/app-test-store npx next dev -p 3100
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

  await content(a, b, pw);

  await sql.end();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}
// ---- The screens of the app (home, calendar, documents, My family, volunteer,
// staff favorites, wishlists, contact) and that each school only sees its own. ----
async function content(a: number, b: number, pw: string) {
  const year = async (s: number) => (await sql<{ id: number }[]>`select id from school_years where school_id = ${s} and status = 'active'`)[0].id;
  const ya = await year(a);
  const yb = await year(b);
  await sql`update school_years set modules = '{families,requests,volunteer,staff_favorites,wishlists}', notice_auto_days = 5,
    email = 'office@alpha.example', phone_display = '(303) 555-0100', phone_href = 'tel:3035550100', address = '1 Main St, Town', office_hours = '8–4'
    where id = ${ya}`;
  await sql`update school_years set modules = '{families,requests}' where id = ${yb}`;
  const day = (n: number) => sql`current_date + ${n}::int`;
  await sql`insert into events (school_id, year_id, event_date, end_date, category, title, details, link_url) values
    (${a}, ${ya}, ${day(2)}, ${day(3)}, 'noclasses', 'Teacher work days', '', ''),
    (${a}, ${ya}, ${day(1)}, null, 'faith', 'Mass', 'Church', 'doc/999'),
    (${a}, ${ya}, ${day(40)}, null, 'academic', 'Far away exam', '', ''),
    (${b}, ${yb}, ${day(1)}, null, 'academic', 'BETA SECRET EVENT', '', '')`;
  const [cat] = await sql<{ id: number }[]>`insert into document_categories (school_id, year_id, key, name, description) values (${a}, ${ya}, 'forms', 'Forms', 'All forms') returning id`;
  const [catB] = await sql<{ id: number }[]>`insert into document_categories (school_id, year_id, key, name, description) values (${b}, ${yb}, 'forms', 'Forms', '') returning id`;
  const [docA] = await sql<{ id: number }[]>`insert into documents (school_id, year_id, category_id, title, href, file_key, file_name, content_type, most_used_rank)
    values (${a}, ${ya}, ${cat.id}, 'Lunch form', 'x', 'alpha/lunch.pdf', 'lunch.pdf', 'application/pdf', 1) returning id`;
  await sql`update documents set href = ${`doc/${docA.id}`} where id = ${docA.id}`;
  await sql`insert into documents (school_id, year_id, category_id, title, href, kind) values (${a}, ${ya}, ${cat.id}, 'Parish', 'https://parish.example', 'ext')`;
  const [docB] = await sql<{ id: number }[]>`insert into documents (school_id, year_id, category_id, title, href, file_key, file_name, content_type)
    values (${b}, ${yb}, ${catB.id}, 'BETA SECRET DOC', 'x', 'beta/secret.pdf', 'secret.pdf', 'application/pdf') returning id`;
  await sql`insert into links (school_id, year_id, placement, label, href) values (${a}, ${ya}, 'popular', 'Lunch menu', 'assets/lunch.pdf'), (${a}, ${ya}, 'top', 'Parish website', 'https://parish.example')`;
  await sql`insert into contact_people (school_id, year_id, name, role, email) values (${a}, ${ya}, 'Ana', 'Office', 'ana@alpha.example')`;
  const [fam] = await sql<{ id: number }[]>`select id from families where name = 'The Okafor family'`;
  const [famB] = await sql<{ id: number }[]>`select id from families where name = 'The Other family'`;
  const [kid] = await sql<{ id: number }[]>`insert into children (school_id, family_id, name, grade) values (${a}, ${fam.id}, 'Ada', '3rd grade') returning id`;
  const [kidB] = await sql<{ id: number }[]>`insert into children (school_id, family_id, name, grade) values (${b}, ${famB.id}, 'Beta kid', '1st grade') returning id`;
  const [opp] = await sql<{ id: number }[]>`insert into volunteer_opportunities (school_id, year_id, title, spots, event_date, portal_signup) values (${a}, ${ya}, 'Library helper', 1, ${day(5)}, true) returning id`;
  const [past] = await sql<{ id: number }[]>`insert into volunteer_opportunities (school_id, year_id, title, event_date, portal_signup) values (${a}, ${ya}, 'Old fair', ${day(-5)}, true) returning id`;
  const [staff] = await sql<{ id: number }[]>`insert into staff_favorites (school_id, year_id, name, role, photo_key, favorites) values (${a}, ${ya}, 'Mrs. Lee', 'Teacher', 'alpha/lee.jpg', ${sql.json([{ label: "Snack", value: "Apples" }])}) returning id`;
  await sql`insert into wishlists (school_id, year_id, staff_id, class_text, grp, store_url) values (${a}, ${ya}, ${staff.id}, '3rd grade', 'elementary', 'https://store.example/list')`;

  const signIn = async (email: string) => (await (await post(`/s/${email.startsWith("other") ? "beta" : "alpha"}/api/app/v1/sign-in`, { email, password: pw }, { "x-forwarded-for": "203.0.113.50" })).json()).token as string;
  const t = await signIn("ok@example.com");
  const tb = await signIn("other@example.com");
  const auth = (tok: string) => ({ authorization: `Bearer ${tok}` });
  const json = async (path: string, tok = t) => {
    const r = await get(path, tok);
    return { status: r.status, body: await r.json().catch(() => null) };
  };

  // Public school profile and version.
  let r = await json("/s/alpha/api/app/v1/school", "");
  check("school by code: public, name and colours", r.status === 200 && r.body.school?.name === "Alpha Academy" && r.body.school?.colors?.ink === "#102A43", JSON.stringify(r.body));
  r = await json("/s/nowhere/api/app/v1/school", "");
  check("unknown school code: JSON 404", r.status === 404 && r.body?.error?.code === "not-found", JSON.stringify(r.body));
  r = await json("/api/app/v1/version", "");
  check("minimum app version", r.status === 200 && r.body.minVersion === "1.0.0", JSON.stringify(r.body));

  // Every screen needs a signed-in family.
  for (const p of ["home", "calendar", "documents", `documents/${docA.id}`, "family", "volunteer", "staff-favorites", "wishlists", "contact"]) {
    const x = await get(`/s/alpha/api/app/v1/${p}`);
    check(`${p}: 401 without a token`, x.status === 401, String(x.status));
  }

  r = await json("/s/alpha/api/app/v1/home");
  const h = r.body;
  check("home: the next no-school day as the alert", r.status === 200 && h.alert?.kind === "no-school" && h.alert?.message === "Teacher work days", JSON.stringify(h?.alert));
  check("home: next two weeks only, this school only", h.upcoming?.length === 2 && !JSON.stringify(h).includes("BETA SECRET"), JSON.stringify(h?.upcoming));
  check("home: event link to an uploaded document carries its id", h.upcoming?.some((e: { link: { documentId?: number } | null }) => e.link?.documentId === 999));
  check("home: most used documents and quick links with full addresses",
    h.popularDocuments?.[0]?.link?.documentId === docA.id && h.quickLinks?.[0]?.link?.url === "http://localhost:3100/s/alpha/assets/lunch.pdf", JSON.stringify([h.popularDocuments, h.quickLinks]));
  await sql`insert into notices (school_id, year_id, message, link_href) values (${a}, ${ya}, 'Snow day!', 'https://weather.example')`;
  r = await json("/s/alpha/api/app/v1/home");
  check("home: a notice written by the school wins", r.body.alert?.kind === "notice" && r.body.alert?.message === "Snow day!" && r.body.alert?.link?.external === true, JSON.stringify(r.body.alert));

  r = await json("/s/alpha/api/app/v1/calendar");
  check("calendar: the whole year of this school", r.status === 200 && r.body.events?.length === 3 && !JSON.stringify(r.body).includes("BETA SECRET"), String(r.body?.events?.length));
  check("calendar: multi-day event keeps its last day", r.body.events?.some((e: { endDate: string | null; category: string }) => e.category === "noclasses" && e.endDate));
  r = await json("/s/alpha/api/app/v1/calendar?from=nonsense");
  check("calendar: bad dates get 400", r.status === 400, String(r.status));

  r = await json("/s/alpha/api/app/v1/documents");
  check("documents: groups and items", r.status === 200 && r.body.groups?.[0]?.items?.length === 2 && !JSON.stringify(r.body).includes("BETA SECRET"), JSON.stringify(r.body));
  r = await json(`/s/alpha/api/app/v1/documents/${docA.id}`);
  check("document: a short-lived link to the file", r.status === 200 && typeof r.body.url === "string" && r.body.url.length > 10 && r.body.expiresIn === 600, JSON.stringify(r.body));
  r = await json(`/s/alpha/api/app/v1/documents/${docB.id}`);
  check("document of another school: 404", r.status === 404, String(r.status));

  r = await json("/s/alpha/api/app/v1/family");
  check("family: details, own children, choices", r.status === 200 && r.body.children?.length === 1 && r.body.children[0].name === "Ada" && r.body.choices?.absenceReasons?.length === 4, JSON.stringify(r.body));
  const send = (path: string, body: unknown, tok = t) => post(`/s/alpha/api/app/v1/${path}`, body, auth(tok));
  let x = await send("family/absences", { childId: kid.id, dateFrom: (await sql<{ d: string }[]>`select (current_date + 1)::text as d`)[0].d, reason: "sick" });
  check("absence sent: 201", x.status === 201, `${x.status} ${await x.text()}`);
  x = await send("family/absences", { childId: kidB.id, dateFrom: "2026-12-20", reason: "sick" });
  let xe = await x.json();
  check("absence for a child of another family: refused (422, childId)", x.status === 422 && xe.error?.field === "childId", JSON.stringify(xe));
  x = await send("family/absences", { childId: kid.id, dateFrom: "2026-12-20", reason: "constructor" });
  xe = await x.json();
  check("absence with an unknown reason: 422", x.status === 422 && xe.error?.field === "reason", JSON.stringify(xe));
  x = await send("family/requests", { type: "early_pickup", date: (await sql<{ d: string }[]>`select (current_date + 2)::text as d`)[0].d, message: "Dentist at 2", childId: kid.id });
  check("request sent: 201", x.status === 201, `${x.status} ${await x.text()}`);
  x = await send("family/details", { parentNames: "Ngozi and Tunde Okafor", phone: "303-555-0199" });
  check("details saved: 200", x.status === 200, `${x.status} ${await x.text()}`);
  r = await json("/s/alpha/api/app/v1/family");
  check("family: shows what was sent and the new details", r.body.sent?.length === 2 && r.body.family?.parentNames === "Ngozi and Tunde Okafor", JSON.stringify(r.body.sent));
  x = await fetch(`${base}/s/alpha/api/app/v1/family/absences`, { method: "POST", headers: { "content-type": "text/plain", ...auth(t) }, body: "{}" });
  check("a form that is not JSON: 400", x.status === 400, String(x.status));

  r = await json("/s/alpha/api/app/v1/volunteer");
  const o = r.body.opportunities?.find((v: { id: number }) => v.id === opp.id);
  check("volunteer: opportunities with spots left", r.status === 200 && o?.spotsLeft === 1 && o?.canSignUp === true && o?.signedUp === false, JSON.stringify(o));
  x = await post(`/s/alpha/api/app/v1/volunteer/${opp.id}`, {}, auth(t));
  check("volunteer sign-up: 200 joined", x.status === 200 && (await x.json()).result === "joined", String(x.status));
  x = await post(`/s/alpha/api/app/v1/volunteer/${past.id}`, {}, auth(t));
  check("past date: 409 closed", x.status === 409, String(x.status));
  x = await fetch(`${base}/s/alpha/api/app/v1/volunteer/${opp.id}`, { method: "DELETE", headers: auth(t) });
  check("cancel sign-up: 200 left", x.status === 200 && (await x.json()).result === "left", String(x.status));

  r = await json("/s/alpha/api/app/v1/staff-favorites");
  check("staff favorites: cards with a photo link", r.status === 200 && r.body.staff?.[0]?.name === "Mrs. Lee" && r.body.staff[0].photoUrl.length > 10, JSON.stringify(r.body));
  r = await json("/s/alpha/api/app/v1/wishlists");
  check("wishlists: the teacher's name from the staff card", r.status === 200 && r.body.wishlists?.[0]?.name === "Mrs. Lee", JSON.stringify(r.body));
  r = await json("/s/alpha/api/app/v1/contact");
  check("contact: office, people and links", r.status === 200 && r.body.office?.email === "office@alpha.example" && r.body.people?.length === 1 && r.body.links?.[0]?.link?.external === true, JSON.stringify(r.body));

  // A school without those modules: the sections answer "module-off".
  for (const p of ["volunteer", "staff-favorites", "wishlists"]) {
    const y = await json(`/s/beta/api/app/v1/${p}`, tb);
    check(`${p} at a school without it: 404 module-off`, y.status === 404 && y.body?.error?.code === "module-off", JSON.stringify(y));
  }
  x = await post(`/s/beta/api/app/v1/volunteer/${opp.id}`, {}, auth(tb));
  check("volunteer sign-up at a school without it: 404", x.status === 404, String(x.status));
  // Family of school B with its token at school A's address: nothing.
  for (const p of ["home", "documents", "family", `documents/${docA.id}`]) {
    const y = await get(`/s/alpha/api/app/v1/${p}`, tb);
    check(`${p}: another school's token gets 403`, y.status === 403, String(y.status));
  }

  // A suspended school: the app gets a clear answer (last, because the proxy
  // keeps school states for 20 seconds).
  await sql`update schools set status = 'suspended' where id = ${b}`;
  await new Promise((ok) => setTimeout(ok, 21_000));
  r = await json("/s/beta/api/app/v1/school", "");
  check("suspended school: JSON 403 'suspended'", r.status === 403 && r.body?.error?.code === "suspended", `${r.status} ${JSON.stringify(r.body)}`);
  const y2 = await get("/s/beta/api/app/v1/home", tb);
  check("suspended school: its families' tokens get nothing", y2.status === 403, String(y2.status));
}

main().catch(async (err) => {
  console.error(err);
  await sql.end();
  process.exit(1);
});
