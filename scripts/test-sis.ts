// Checks for the school data sources (lib/sis): the demo data, the OneRoster
// client (against a small local OneRoster server serving the demo data), and the
// sync into the portal's tables. Made-up data only, on a THROWAWAY database:
//
//   createdb sis_test && psql sis_test -f db/schema.sql
//   TEST_DATABASE_URL=postgres://.../sis_test npx tsx scripts/test-sis.ts
//
// The script refuses to run if the database already has schools.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import postgres from "postgres";
import { households, readRoster } from "../lib/sis/adapter";
import { FactsAdapter, FactsNotReady } from "../lib/sis/facts-adapter";
import { sourceFor } from "../lib/sis/index";
import { generateMockData, MockAdapter } from "../lib/sis/mock";
import { OneRosterAdapter } from "../lib/sis/oneroster-adapter";
import { gradeLabel, syncSchool } from "../lib/sis/sync";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Set TEST_DATABASE_URL to a throwaway database.");
const sql = postgres(url, { max: 4, onnotice: () => {} });

let passed = 0, failed = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name}`, detail ?? ""); }
}
const section = (t: string) => console.log(`\n${t}`);
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const GRADES = ["Preschool", "Pre-K", "Kindergarten", "1st grade", "2nd grade", "3rd grade", "4th grade", "5th grade", "6th grade", "7th grade", "8th grade"];

async function main() {
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from schools`;
  if (n > 0) throw new Error("This database has schools. Use a throwaway database.");

  section("Demo data (MockAdapter)");
  const a = generateMockData({ seed: 7, families: 40 }), b = generateMockData({ seed: 7, families: 40 });
  check("same settings give the same people", JSON.stringify(a) === JSON.stringify(b));
  check("another seed gives other people", JSON.stringify(generateMockData({ seed: 8, families: 40 }).students) !== JSON.stringify(a.students));
  const users = [...a.students, ...a.teachers, ...a.parents];
  const ids = new Set(users.map((u) => u.sourcedId));
  check("every record has sourcedId, status and an ISO dateLastModified",
    [...users, ...a.classes, ...a.enrollments, ...a.sessions].every((r) => r.sourcedId && ["active", "tobedeleted"].includes(r.status) && ISO.test(r.dateLastModified)));
  check("ids are unique", ids.size === users.length);
  check("every user has a primary role in the school", users.every((u) => u.roles.some((r) => r.roleType === "primary" && r.org.sourcedId === a.school.sourcedId)));
  check("students have one CEDS grade", a.students.every((s) => s.grades?.length === 1 && /^(PR|PK|KG|0[1-8])$/.test(s.grades[0])));
  check("parent and student links go both ways", a.students.every((s) => s.agents.every((g) => a.parents.find((p) => p.sourcedId === g.sourcedId)?.agents.some((x) => x.sourcedId === s.sourcedId))));
  const classIds = new Set(a.classes.map((c) => c.sourcedId));
  check("enrollments point to existing users and classes", a.enrollments.every((e) => ids.has(e.user.sourcedId) && classIds.has(e.class.sourcedId)));
  check("every student is in their grade's homeroom", a.students.every((s) => a.enrollments.some((e) => e.user.sourcedId === s.sourcedId && e.class.sourcedId === `cls-hr-${s.grades![0]}`)));
  check("emails are only example.com addresses", users.every((u) => !u.email || /@(demo-school\.)?example\.com$/.test(u.email)));
  check("phones are only 555-01xx", a.parents.every((p) => /^\(303\) 555-01\d\d$/.test(p.phone ?? "")));
  const homes = households(a);
  check("40 households plus the second home of the shared-custody child", homes.length === 41, homes.length);
  check("one child is listed in two households", homes.reduce((k, h) => k + h.sharedStudents.length, 0) === 1);
  check("every student is placed once", homes.reduce((k, h) => k + h.students.length, 0) === a.students.length);
  const noMeta = households({ students: a.students, parents: a.parents.map((p) => ({ ...p, metadata: {} })) });
  check("without household ids, parents who share children are one household", noMeta.length === 40, noMeta.length);

  section("Grades");
  check("PR -> Preschool", gradeLabel("PR", GRADES) === "Preschool");
  check("PK -> Pre-K", gradeLabel("PK", GRADES) === "Pre-K");
  check("KG -> Kindergarten", gradeLabel("KG", GRADES) === "Kindergarten");
  check("03 -> 3rd grade", gradeLabel("03", GRADES) === "3rd grade");
  check("11 (not a grade of the school) stays as the code", gradeLabel("11", GRADES) === "11");

  section("OneRoster client against a local OneRoster server");
  const data = generateMockData({ seed: 3, families: 25 });
  let tokenCalls = 0, unauth = 0;
  const server = createServer((req, res) => {
    const u = new URL(req.url ?? "/", "http://x");
    if (u.pathname === "/token") {
      tokenCalls++;
      const ok = req.headers.authorization === `Basic ${Buffer.from("cid:secret").toString("base64")}`;
      res.writeHead(ok ? 200 : 401, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(ok ? { access_token: "tok", expires_in: 3600, token_type: "bearer" } : { error: "invalid_client" }));
    }
    if (req.headers.authorization !== "Bearer tok") { unauth++; res.writeHead(401); return res.end(); }
    const p = u.pathname.replace("/ims/oneroster/rostering/v1p2", "");
    const page = <T,>(key: string, items: T[]) => {
      const limit = Number(u.searchParams.get("limit") ?? 100), offset = Number(u.searchParams.get("offset") ?? 0);
      res.writeHead(200, { "Content-Type": "application/json", "X-Total-Count": String(items.length) });
      res.end(JSON.stringify({ [key]: items.slice(offset, offset + limit) }));
    };
    const sch = `/schools/${data.school.sourcedId}`;
    if (p === sch) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ org: data.school })); }
    if (p === `${sch}/students`) return page("users", data.students);
    if (p === `${sch}/teachers`) return page("users", data.teachers);
    if (p === `${sch}/classes`) return page("classes", data.classes);
    if (p === `${sch}/enrollments`) return page("enrollments", data.enrollments);
    if (p === "/academicSessions") return page("academicSessions", data.sessions);
    if (p === "/users") return page("users", [...data.teachers, ...data.parents, ...data.students]);
    res.writeHead(404); res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const or = new OneRosterAdapter({ baseUrl: `${base}/ims/oneroster/rostering/v1p2`, schoolId: data.school.sourcedId, tokenUrl: `${base}/token`, clientId: "cid", clientSecret: "secret", pageSize: 7 });
  const viaServer = await readRoster(or);
  const direct = await readRoster(new MockAdapter({ seed: 3, families: 25 }));
  check("same roster through the server (paged 7 at a time) as from the demo data", JSON.stringify(viaServer) === JSON.stringify(direct));
  check("one token for all the requests", tokenCalls === 1, tokenCalls);
  check("no request went without the token", unauth === 0, unauth);
  const bad = new OneRosterAdapter({ baseUrl: `${base}/ims/oneroster/rostering/v1p2`, schoolId: data.school.sourcedId, tokenUrl: `${base}/token`, clientId: "cid", clientSecret: "wrong" });
  check("a wrong secret gives a clear error", await bad.getStudents().then(() => false, (e) => /token request failed \(401\)/.test(String(e))));
  server.close();

  section("FACTS");
  check("the FACTS source says it is not available yet", await new FactsAdapter().getStudents().then(() => false, (e) => e instanceof FactsNotReady));

  section("Sync into the portal");
  const mk = async (slug: string, demo: boolean) => {
    const [s] = await sql<{ id: number }[]>`insert into schools (slug, name, school_year, is_demo) values (${slug}, ${slug}, '2026–27', ${demo}) returning id`;
    await sql`insert into school_years (school_id, label, starts_on, ends_on, status) values (${s.id}, '2026–27', '2026-07-01', '2027-06-30', 'active')`;
    return s.id;
  };
  const real = await mk("realschool", false);
  const [fam] = await sql<{ id: number }[]>`insert into families (school_id, name, status) values (${real}, 'Real family', 'approved') returning id`;
  await sql`insert into children (school_id, family_id, name, grade, facts_id) values (${real}, ${fam.id}, 'Real child', '2nd grade', 'F1')`;
  const snapshot = async () => JSON.stringify(await sql`
    select (select json_agg(f order by f.id) from families f where school_id = ${real}) as f,
           (select json_agg(c order by c.id) from children c where school_id = ${real}) as c,
           (select json_agg(s order by s.id) from schools s where id = ${real}) as s`);
  const before = await snapshot();

  check("a real school cannot be set to demo data (database rule)",
    await sql`update schools set sis_source = 'mock' where id = ${real}`.then(() => false, () => true));
  check("demo data is refused for a school not marked demo (code rule)",
    (() => { try { sourceFor({ slug: "x", name: "x", isDemo: false, source: "mock", config: {} }); return false; } catch { return true; } })());
  check("a school without a data source cannot sync", await syncSchool(sql, real, "test").then(() => false, () => true));

  const demo = await mk("demo", true);
  await sql`update schools set sis_source = 'mock', sis_config = ${sql.json({ seed: 5, families: 30 })} where id = ${demo}`;
  const first = await syncSchool(sql, demo, "test");
  const counts = async () => (await sql<{ f: number; c: number; left: number; cy: number }[]>`
    select (select count(*)::int from families where school_id = ${demo}) f,
           (select count(*)::int from children where school_id = ${demo}) c,
           (select count(*)::int from children where school_id = ${demo} and left_school) "left",
           (select count(*)::int from child_years y join children c on c.id = y.child_id where c.school_id = ${demo}) cy`)[0];
  const c1 = await counts();
  check("first sync creates every household and student", first.newFamilies === 31 && c1.f === 31 && first.newStudents === c1.c && c1.c > 30, { first, c1 });
  check("each student has this year's grade", c1.cy === c1.c);
  check("families are approved and without an account",
    (await sql`select 1 from families where school_id = ${demo} and (status <> 'approved' or user_id is not null)`).length === 0);
  check("every student got a homeroom teacher and a grade of the school",
    (await sql`select 1 from children c join schools s on s.id = c.school_id where c.school_id = ${demo} and (c.teacher = '' or not (s.grades ? c.grade))`).length === 0);
  const again = await syncSchool(sql, demo, "test");
  check("second sync with the same data changes nothing", again.newFamilies === 0 && again.updatedFamilies === 0 && again.newStudents === 0 && again.updatedStudents === 0, again);

  await sql`update schools set sis_config = sis_config || '{"round": 1}'::jsonb where id = ${demo}`;
  const r1 = await syncSchool(sql, demo, "test");
  const c2 = await counts();
  check("round 1: one new family", r1.newFamilies === 1 && c2.f === c1.f + 1, r1);
  check("round 1: a withdrawn student is kept, marked as left", c2.left === 1 && r1.withdrawn === 1, c2);
  check("round 1: the new family's children are added and two students changed", r1.newStudents === c2.c - c1.c && r1.updatedStudents === 2, r1);

  check("the other school's families, children and settings did not change", (await snapshot()) === before);
  check("each sync was recorded", (await sql`select 1 from sis_syncs where school_id = ${demo}`).length === 3);

  console.log(`\n${passed} passed, ${failed} failed`);
  await sql.end();
  if (failed) process.exit(1);
}

main().catch(async (e) => { console.error(e); await sql.end(); process.exit(1); });
