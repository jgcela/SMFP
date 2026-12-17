// The one door through which the portal reads a school's roster (families,
// students, teachers, classes). The portal never calls FACTS, a OneRoster server
// or the demo generator directly: it asks a RosterSource, and lib/sis/index.ts
// picks which one from schools.sis_source.
//
//   mock      -> lib/sis/mock.ts       made-up people (Faker), for the demo school
//   oneroster -> lib/sis/oneroster-adapter.ts   any OneRoster 1.2 server
//   facts     -> lib/sis/facts-adapter.ts       not written yet (needs FACTS' documentation)
//
// Grades, attendance, billing and messages are NOT part of this interface yet:
// they are not in OneRoster's rostering part and their FACTS shape is unknown.
import { HOUSEHOLD_KEY, hasRole, type AcademicSession, type Class, type Enrollment, type Org, type User } from "./oneroster";

export type SourceKind = "mock" | "oneroster" | "facts";

export interface RosterSource {
  readonly kind: SourceKind;
  getSchool(): Promise<Org>;
  getAcademicSessions(): Promise<AcademicSession[]>;
  getStudents(): Promise<User[]>;
  getTeachers(): Promise<User[]>;
  /** Parents, guardians and relatives of the school's students. */
  getParents(): Promise<User[]>;
  getClasses(): Promise<Class[]>;
  getEnrollments(): Promise<Enrollment[]>;
}

export type Roster = {
  school: Org; sessions: AcademicSession[];
  students: User[]; teachers: User[]; parents: User[];
  classes: Class[]; enrollments: Enrollment[];
};

/** Everything a source has for its school, read once. */
export async function readRoster(src: RosterSource): Promise<Roster> {
  const [school, sessions, students, teachers, parents, classes, enrollments] = await Promise.all([
    src.getSchool(), src.getAcademicSessions(), src.getStudents(), src.getTeachers(),
    src.getParents(), src.getClasses(), src.getEnrollments(),
  ]);
  return { school, sessions, students, teachers, parents, classes, enrollments };
}

export type Household = {
  id: string;             // stable: the source's household id, or "p:" + the first parent's sourcedId
  name: string;           // "Rivera" or "Rivera / Chen"
  parents: User[];        // in sourcedId order
  students: User[];       // students whose FIRST household this is
  sharedStudents: User[]; // students who are also in another household (listed in both)
};

const householdOf = (p: User) => {
  const v = p.metadata?.[HOUSEHOLD_KEY];
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

/**
 * Groups parents into households and places each student in one of them.
 * With the household metadata: parents with the same id live together. Without
 * it: parents who share a child are one household. A student whose parents live
 * in two households is placed in the first one (lowest id), like the FACTS import.
 */
export function households(r: Pick<Roster, "students" | "parents">): Household[] {
  const parents = r.parents.filter((p) => p.status === "active" && hasRole(p, "parent", "guardian", "relative"));
  const byId = new Map(parents.map((p) => [p.sourcedId, p]));
  // Union-find over parents.
  const up = new Map<string, string>();
  const find = (x: string): string => { const u = up.get(x) ?? x; if (u === x) return x; const root = find(u); up.set(x, root); return root; };
  const join = (a: string, b: string) => { const ra = find(a), rb = find(b); if (ra !== rb) up.set(ra < rb ? rb : ra, ra < rb ? ra : rb); };
  const explicit = new Map<string, string>();
  for (const p of parents) {
    const h = householdOf(p);
    if (h) { const first = explicit.get(h); if (first) join(first, p.sourcedId); else explicit.set(h, p.sourcedId); }
  }
  for (const s of r.students) {
    const ps = s.agents.map((a) => a.sourcedId).filter((id) => byId.has(id) && !householdOf(byId.get(id)!));
    for (let i = 1; i < ps.length; i++) join(ps[0], ps[i]);
  }
  const groups = new Map<string, User[]>();
  for (const p of parents) { const k = find(p.sourcedId); groups.set(k, [...(groups.get(k) ?? []), p]); }
  const out = new Map<string, Household>();
  for (const [root, members] of groups) {
    members.sort((a, b) => (a.sourcedId < b.sourcedId ? -1 : 1));
    const h = householdOf(members[0]);
    const lastNames = [...new Set(members.map((m) => m.familyName.trim()).filter(Boolean))];
    out.set(root, { id: h ? `h:${h}` : `p:${members[0].sourcedId}`, name: lastNames.join(" / ") || "Family", parents: members, students: [], sharedStudents: [] });
  }
  for (const s of r.students) {
    const homes = [...new Set(s.agents.filter((a) => byId.has(a.sourcedId)).map((a) => find(a.sourcedId)))]
      .map((k) => out.get(k)!).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (!homes.length) continue;
    homes[0].students.push(s);
    for (const h of homes.slice(1)) h.sharedStudents.push(s);
  }
  return [...out.values()].filter((h) => h.students.length || h.sharedStudents.length).sort((a, b) => (a.id < b.id ? -1 : 1));
}
