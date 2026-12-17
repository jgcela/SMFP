// Creates (or refreshes) the DEMO school at /s/demo: a school with only made-up
// people, for trying the portal without touching any real school.
//
//   DEMO_DATABASE_URL=postgres://… DEMO_PASSWORD='…' npx tsx scripts/demo-school.ts [--reset]
//
// What it does, in the demo school only:
//   1. creates the school (slug "demo", marked is_demo) and its active year, with
//      contact details, a notice, calendar events and two contact people (all invented);
//   2. sets its data source to "mock" and runs the same sync the panel runs
//      (lib/sis/sync.ts): ~60 made-up families and their children, in OneRoster format;
//   3. creates three sign-ins on @demo.famitenly.test (office + two parents),
//      all with DEMO_PASSWORD. Nothing is emailed.
// --reset first deletes the demo school and those sign-ins, then builds it again.
//
// Safety: it refuses to run if a school with the code "demo" exists and is not
// marked as demo, and it never reads or writes another school's rows.
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import postgres from "postgres";
import { newFamilyCode } from "../lib/family";
import { contrast, mix } from "../lib/panel-theme";
import { syncSchool } from "../lib/sis/sync";

const SLUG = "demo";
const NAME = "Maple Grove Demo School";
const DOMAIN = "demo.famitenly.test";
const PRIMARY = "#1F5F8B", ACCENT = "#E0A526";
const MODULES = ["families", "requests", "volunteer", "staff_favorites", "wishlists"];

const url = process.env.DEMO_DATABASE_URL;
const password = process.env.DEMO_PASSWORD ?? "";
if (!url) throw new Error("Set DEMO_DATABASE_URL.");
if (password.length < 10) throw new Error("Set DEMO_PASSWORD (10 characters or more) for the demo sign-ins.");
const reset = process.argv.includes("--reset");
const sql = postgres(url, { max: 1, onnotice: () => {} });

const yearLabel = (now = new Date()) => {
  const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return { label: `${y}–${String((y + 1) % 100).padStart(2, "0")}`, first: y };
};
const ink = contrast(PRIMARY, "#FFFFFF") >= 4.5 ? PRIMARY : mix(PRIMARY, "#000000", 0.6);
const theme = {
  shortName: "Maple Grove Demo", markUrl: "",
  colors: {
    page: mix(PRIMARY, "#FFFFFF", 0.06), surface: "#FFFFFF", ink, text: "#1F2937", muted: "#4B5563",
    line: mix(PRIMARY, "#FFFFFF", 0.12), soft: mix(PRIMARY, "#FFFFFF", 0.14), accent: ACCENT, link: ink,
  },
  categories: {}, portal: { primary: PRIMARY, accent: ACCENT },
};
const day = (offset: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };

async function demoSchool() {
  const [s] = await sql<{ id: number; is_demo: boolean }[]>`select id, is_demo from schools where slug = ${SLUG}`;
  if (s && !s.is_demo) throw new Error(`A school with the code “${SLUG}” exists and is NOT a demo school. Nothing was changed.`);
  return s ?? null;
}

async function removeDemo(id: number) {
  await sql.begin(async (tx) => {
    // Only sign-ins on the demo domain that belong to no other school.
    await tx`delete from auth_user u where u.email like ${"%@" + DOMAIN}
      and not exists (select 1 from school_staff x where x.user_id = u.id and x.school_id <> ${id})
      and not exists (select 1 from family_users x where x.user_id = u.id and x.school_id <> ${id})`;
    await tx`delete from schools where id = ${id} and is_demo`;
  });
}

async function createSchool(): Promise<number> {
  const { label, first } = yearLabel();
  return sql.begin(async (tx) => {
    const [s] = await tx<{ id: number }[]>`
      insert into schools (slug, name, city, region, school_year, timezone, plan, status, modules, panel_theme, family_code,
                           phone_display, phone_href, email, office_hours, address, is_demo, sis_source, sis_config)
      values (${SLUG}, ${NAME}, 'Denver', 'CO', ${label}, 'America/Denver', 'essential', 'trial', ${MODULES}, ${tx.json(theme)}, ${newFamilyCode()},
              '(303) 555-0100', 'tel:+13035550100', ${"office@" + DOMAIN}, 'Monday to Friday, 7:30 am – 3:30 pm',
              '100 Example Street, Denver, CO 80000', true, 'mock', ${tx.json({ seed: 2026, families: 60, round: 0 })})
      returning id`;
    const [y] = await tx<{ id: number }[]>`
      insert into school_years (school_id, label, starts_on, ends_on, status, activated_at, panel_theme, modules,
        phone_display, phone_href, email, office_hours, address, created_by)
      values (${s.id}, ${label}, ${`${first}-07-01`}, ${`${first + 1}-06-30`}, 'active', now(), ${tx.json(theme)}, ${MODULES},
        '(303) 555-0100', 'tel:+13035550100', ${"office@" + DOMAIN}, 'Monday to Friday, 7:30 am – 3:30 pm',
        '100 Example Street, Denver, CO 80000', 'demo script')
      returning id`;
    await tx`insert into notices (school_id, year_id, message, link_label, link_href)
      values (${s.id}, ${y.id}, 'This is the DEMO school: every family, student and teacher here is made up.', 'See the calendar', '#calendar')`;
    const events: [number, number | null, string, string, string][] = [
      [2, null, "academic", "Science fair", "Gym, 9:00 am – 12:00 pm"],
      [5, null, "faith", "School Mass", "Church, 8:30 am"],
      [9, 11, "noclasses", "Teacher planning days", "No classes"],
      [14, null, "community", "Family breakfast", "Cafeteria, 7:15 am"],
      [20, null, "health", "Vision screening", "Grades K, 2, 4 and 6"],
      [27, null, "academic", "Report cards sent home", ""],
    ];
    for (const [i, [a, b, cat, title, details]] of events.entries()) {
      await tx`insert into events (school_id, year_id, event_date, end_date, category, title, details, sort_order)
        values (${s.id}, ${y.id}, ${day(a)}, ${b === null ? null : day(b)}, ${cat}, ${title}, ${details}, ${i})`;
    }
    await tx`insert into contact_people (school_id, year_id, name, role, email, sort_order) values
      (${s.id}, ${y.id}, 'Front office', 'Attendance and general questions', ${"office@" + DOMAIN}, 0),
      (${s.id}, ${y.id}, 'Principal', 'Principal', ${"principal@" + DOMAIN}, 1)`;
    return s.id;
  });
}

async function signIn(email: string, name: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth_user where email = ${email}`;
  const id = u?.id ?? randomUUID().replace(/-/g, "");
  const hash = await hashPassword(password);
  await sql.begin(async (tx) => {
    if (!u) await tx`insert into auth_user (id, name, email, email_verified) values (${id}, ${name}, ${email}, true)`;
    await tx`delete from auth_account where user_id = ${id} and provider_id = 'credential'`;
    await tx`insert into auth_account (id, account_id, provider_id, user_id, password)
      values (${randomUUID().replace(/-/g, "")}, ${id}, 'credential', ${id}, ${hash})`;
  });
  return id;
}

async function main() {
  let s: { id: number; is_demo: boolean } | null = await demoSchool();
  if (s && reset) { await removeDemo(s.id); s = null; console.log("Old demo school deleted."); }
  const id = s?.id ?? (await createSchool());
  console.log(`${s ? "Demo school found" : "Demo school created"} (id ${id}, /s/${SLUG}).`);

  const sum = await syncSchool(sql, id, "Demo data sync");
  console.log(`Sync: ${sum.families} families (${sum.newFamilies} new), ${sum.students} students (${sum.newStudents} new), ` +
    `${sum.teachers} teachers, ${sum.classes} classes${sum.unknownGrades.length ? `; unknown grades ${sum.unknownGrades.join(", ")}` : ""}.`);

  const office = await signIn(`office@${DOMAIN}`, "Demo office");
  await sql`insert into school_staff (user_id, school_id, role) values (${office}, ${id}, 'admin') on conflict do nothing`;
  // Two families with more than one child, the same ones every time (by their source id).
  const fams = await sql<{ id: number; name: string }[]>`
    select f.id, f.name from families f
    where f.school_id = ${id} and f.sis_id is not null
      and (select count(*) from children c where c.family_id = f.id and not c.left_school) >= 2
    order by f.sis_id limit 2`;
  for (const [i, f] of fams.entries()) {
    const email = `parent${i + 1}@${DOMAIN}`;
    const uid = await signIn(email, `${f.name} family (demo)`);
    await sql`insert into family_users (family_id, user_id, school_id) values (${f.id}, ${uid}, ${id}) on conflict do nothing`;
    console.log(`Parent sign-in ${email} -> ${f.name} family.`);
  }
  console.log(`Office sign-in office@${DOMAIN}. All demo sign-ins use DEMO_PASSWORD.`);
}

main().then(() => sql.end(), async (e) => { console.error(e instanceof Error ? e.message : e); await sql.end(); process.exit(1); });
