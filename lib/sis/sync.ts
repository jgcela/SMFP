// Copies a school's roster from its data source into the portal's own tables:
// households -> families (families.sis_id), students -> children (children.sis_id),
// homeroom teacher -> children.teacher, and the grade for the active year.
//
// Rules:
//  - Only rows of THIS school that came from the data source are written
//    (sis_id set). Families who signed up, FACTS imports (facts_id) and any
//    other school are never touched.
//  - Families are created approved and without an account.
//  - A student marked "tobedeleted" is kept but marked as left the school.
//    A student missing from the source is left as it is (nothing is deleted).
//  - Running it twice with the same data changes nothing.
import { households, readRoster, type Roster } from "./adapter";
import { sourceFor, type SchoolSource, type SourceSetting } from "./index";
import type { User } from "./oneroster";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

export type SyncSummary = {
  source: SourceSetting;
  families: number; newFamilies: number; updatedFamilies: number;
  students: number; newStudents: number; updatedStudents: number; withdrawn: number;
  sharedStudents: number; parents: number; teachers: number; classes: number;
  unknownGrades: string[];
};

const ORD = ["1st", "2nd", "3rd"];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const CEDS_NAMES: Record<string, string[]> = {
  IT: ["Infant/toddler"], PR: ["Preschool", "PK3", "Pre-school"], PK: ["Pre-K", "Prekindergarten", "PK4"],
  TK: ["Transitional Kindergarten", "TK"], KG: ["Kindergarten", "K"],
};

/** A OneRoster grade code (CEDS) as one of the school's grades; the code itself if none matches. */
export function gradeLabel(code: string, grades: string[]): string {
  const find = (label: string) => grades.find((g) => norm(g) === norm(label));
  const n = /^0*(\d{1,2})$/.exec(code ?? "");
  if (n && Number(n[1]) >= 1) {
    const k = Number(n[1]);
    return find(`${k <= 3 ? ORD[k - 1] : `${k}th`} grade`) ?? find(`Grade ${k}`) ?? code;
  }
  for (const name of CEDS_NAMES[code?.toUpperCase()] ?? []) { const g = find(name); if (g) return g; }
  return find(code ?? "") ?? code ?? "";
}

const fullName = (u: User) => `${(u.preferredFirstName || u.givenName).trim()} ${u.familyName.trim()}`.trim();

/** Each student's homeroom teacher (the primary teacher of their active homeroom class). */
export function homeroomTeachers(r: Roster): Map<string, string> {
  const homeroom = new Set(r.classes.filter((c) => c.status === "active" && c.classType === "homeroom").map((c) => c.sourcedId));
  const people = new Map(r.teachers.map((t) => [t.sourcedId, t]));
  const teacherOf = new Map<string, string>();
  for (const e of r.enrollments) {
    if (e.status !== "active" || e.role !== "teacher" || !homeroom.has(e.class.sourcedId)) continue;
    const t = people.get(e.user.sourcedId);
    if (t && (e.primary !== false || !teacherOf.has(e.class.sourcedId))) teacherOf.set(e.class.sourcedId, fullName(t));
  }
  const out = new Map<string, string>();
  for (const e of r.enrollments) {
    if (e.status === "active" && e.role === "student" && teacherOf.has(e.class.sourcedId)) out.set(e.user.sourcedId, teacherOf.get(e.class.sourcedId)!);
  }
  return out;
}

export async function loadSchoolSource(sql: Db, schoolId: number): Promise<SchoolSource & { grades: string[] }> {
  const [s] = await sql`select slug, name, is_demo, sis_source, sis_config, grades from schools where id = ${schoolId}`;
  if (!s) throw new Error("School not found.");
  return { slug: s.slug, name: s.name, isDemo: s.is_demo, source: s.sis_source, config: s.sis_config ?? {}, grades: s.grades ?? [] };
}

export async function syncSchool(sql: Db, schoolId: number, by: string): Promise<SyncSummary> {
  const school = await loadSchoolSource(sql, schoolId);
  const src = sourceFor(school);
  if (!src) throw new Error("This school has no data source.");
  const roster = await readRoster(src);
  const homes = households(roster);
  const teacher = homeroomTeachers(roster);
  const unknown = new Set<string>();

  const fams = homes.map((h) => ({
    sis: h.id, name: h.name,
    parents: h.parents.map(fullName).join(", "),
    phone: h.parents.find((p) => p.phone)?.phone ?? "",
  }));
  const kids = homes.flatMap((h) => h.students.map((s) => {
    const code = s.grades?.[0] ?? "";
    const grade = code ? gradeLabel(code, school.grades) : "";
    if (code && !school.grades.includes(grade)) unknown.add(code);
    return { sis: s.sourcedId, fam: h.id, name: fullName(s), grade, teacher: teacher.get(s.sourcedId) ?? "", left: s.status !== "active" };
  }));

  return sql.begin(async (tx: Db) => {
    await tx`select pg_advisory_xact_lock(hashtext('sis-sync'), ${schoolId})`;
    const [year] = await tx`select id from school_years where school_id = ${schoolId} and status = 'active'`;
    const beforeF = new Map<string, { name: string; parent_names: string; phone: string }>(
      (await tx`select sis_id, name, parent_names, phone from families where school_id = ${schoolId} and sis_id is not null`).map((r: { sis_id: string }) => [r.sis_id, r]));
    const beforeC = new Map<string, { family_sis: string; name: string; grade: string; teacher: string; left_school: boolean }>(
      (await tx`select c.sis_id, f.sis_id as family_sis, c.name, c.grade, c.teacher, c.left_school
        from children c left join families f on f.id = c.family_id
        where c.school_id = ${schoolId} and c.sis_id is not null`).map((r: { sis_id: string }) => [r.sis_id, r]));

    const sum: SyncSummary = {
      source: school.source, families: fams.length, newFamilies: 0, updatedFamilies: 0,
      students: kids.length, newStudents: 0, updatedStudents: 0, withdrawn: kids.filter((k) => k.left).length,
      sharedStudents: homes.reduce((n, h) => n + h.sharedStudents.length, 0),
      parents: roster.parents.length, teachers: roster.teachers.length, classes: roster.classes.length,
      unknownGrades: [...unknown].sort(),
    };
    for (const f of fams) {
      const b = beforeF.get(f.sis);
      if (!b) sum.newFamilies++;
      else if (b.name !== f.name || b.parent_names !== f.parents || b.phone !== f.phone) sum.updatedFamilies++;
    }
    for (const k of kids) {
      const b = beforeC.get(k.sis);
      if (!b) sum.newStudents++;
      else if (b.family_sis !== k.fam || b.name !== k.name || b.grade !== k.grade || b.teacher !== k.teacher || b.left_school !== k.left) sum.updatedStudents++;
    }

    if (fams.length) await tx`
      insert into families (school_id, name, status, decided_at, decided_by, sis_id, parent_names, phone)
      select ${schoolId}, t.name, 'approved', now(), ${by}, t.sis, t.parents, t.phone
      from jsonb_to_recordset(${tx.json(fams)}) as t(sis text, name text, parents text, phone text)
      on conflict (school_id, sis_id) where sis_id is not null do update
        set name = excluded.name, parent_names = excluded.parent_names, phone = excluded.phone
        where (families.name, families.parent_names, families.phone) is distinct from (excluded.name, excluded.parent_names, excluded.phone)`;
    if (kids.length) {
      await tx`
        insert into children (school_id, family_id, name, grade, teacher, sis_id, left_school, updated_by)
        select ${schoolId}, f.id, t.name, t.grade, t.teacher, t.sis, t."left", ${by}
        from jsonb_to_recordset(${tx.json(kids)}) as t(sis text, fam text, name text, grade text, teacher text, "left" boolean)
        join families f on f.school_id = ${schoolId} and f.sis_id = t.fam
        on conflict (school_id, sis_id) where sis_id is not null do update
          set family_id = excluded.family_id, name = excluded.name, grade = excluded.grade, teacher = excluded.teacher,
              left_school = excluded.left_school, updated_at = now(), updated_by = excluded.updated_by
          where (children.family_id, children.name, children.grade, children.teacher, children.left_school)
            is distinct from (excluded.family_id, excluded.name, excluded.grade, excluded.teacher, excluded.left_school)`;
      if (year) await tx`
        insert into child_years (child_id, year_id, grade, teacher)
        select c.id, ${year.id}, c.grade, c.teacher from children c
        where c.school_id = ${schoolId} and c.sis_id = any(${kids.map((k) => k.sis)}::text[])
        on conflict (child_id, year_id) do update set grade = excluded.grade, teacher = excluded.teacher
          where (child_years.grade, child_years.teacher) is distinct from (excluded.grade, excluded.teacher)`;
    }
    await tx`insert into sis_syncs (school_id, source, summary, created_by) values (${schoolId}, ${school.source}, ${tx.json(sum)}, ${by})`;
    return sum;
  });
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One line for the panel: what the sync found and changed. */
export function describeSync(s: SyncSummary) {
  const parts = [
    `${plural(s.families, "family", "families")} (${s.newFamilies} new, ${s.updatedFamilies} changed)`,
    `${plural(s.students, "student")} (${s.newStudents} new, ${s.updatedStudents} changed${s.withdrawn ? `, ${s.withdrawn} left the school` : ""})`,
  ];
  return parts.join(" and ") + (s.unknownGrades.length ? `. Grades not in the school's list: ${s.unknownGrades.join(", ")}.` : ".");
}

/** Records a failed sync (so the panel can show it) and gives back its message. */
export async function recordSyncError(sql: Db, schoolId: number, source: string, by: string, e: unknown): Promise<string> {
  const msg = e instanceof Error ? e.message : String(e);
  await sql`insert into sis_syncs (school_id, source, error, created_by) values (${schoolId}, ${source}, ${msg.slice(0, 500)}, ${by})`;
  return msg;
}
