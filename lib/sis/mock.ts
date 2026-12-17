// Made-up school data in OneRoster 1.2 format, for the demo school only.
// Every person is invented with Faker from a fixed seed, so the same settings
// always give the same people (and a sync run twice changes nothing).
// Emails use example.com and phones 555-01xx, which never reach anyone.
//
// Settings (schools.sis_config): { "seed": 2026, "families": 60, "round": 0 }
//   round 1+ simulates later changes in the school's system: one new family,
//   one student withdrawn, one student moved to another grade.
import { Faker, en, en_US } from "@faker-js/faker";
import type { RosterSource } from "./adapter";
import { HOUSEHOLD_KEY, ref, type AcademicSession, type Class, type Course, type Enrollment, type Org, type User } from "./oneroster";

export type MockConfig = { seed?: number; families?: number; round?: number; schoolName?: string };

export const MOCK_GRADES = ["PR", "PK", "KG", "01", "02", "03", "04", "05", "06", "07", "08"] as const;
const GRADE_TITLE: Record<string, string> = { PR: "Preschool", PK: "Pre-K", KG: "Kindergarten" };
const gradeTitle = (g: string) => GRADE_TITLE[g] ?? `Grade ${Number(g)}`;
const SPECIALS = ["Art", "Music", "Physical Education", "Spanish"] as const;

const BASE_DATE = "2026-08-01T12:00:00.000Z";
const changedOn = (round: number) => `2026-09-${String(Math.min(round, 28)).padStart(2, "0")}T12:00:00.000Z`;
const pad = (n: number, w = 4) => String(n).padStart(w, "0");
const ascii = (s: string) => s.normalize("NFD").replace(/[^A-Za-z]/g, "").toLowerCase();

export type MockData = {
  school: Org; sessions: AcademicSession[]; courses: Course[];
  students: User[]; teachers: User[]; parents: User[]; classes: Class[]; enrollments: Enrollment[];
};

export function generateMockData(cfg: MockConfig = {}): MockData {
  const seed = Number.isInteger(cfg.seed) ? cfg.seed! : 2026;
  const familyCount = Math.min(Math.max(Number.isInteger(cfg.families) ? cfg.families! : 60, 1), 500);
  const round = Math.max(Number.isInteger(cfg.round) ? cfg.round! : 0, 0);
  const f = new Faker({ locale: [en_US, en], seed });

  const school: Org = { sourcedId: "org-demo", status: "active", dateLastModified: BASE_DATE, name: cfg.schoolName ?? "Demo School", type: "school", identifier: "DEMO" };
  const orgRef = ref("org", school.sourcedId);
  const year: AcademicSession = {
    sourcedId: "as-2027", status: "active", dateLastModified: BASE_DATE, title: "2026–27",
    type: "schoolYear", startDate: "2026-07-01", endDate: "2027-06-30", schoolYear: "2027",
  };
  const yearRef = ref("academicSession", year.sourcedId);
  const usedEmails = new Set<string>();
  let phoneN = 0; // 555-0101 to 555-0199 (555-0100 is the school itself)
  const phone = () => `(303) 555-01${pad(1 + (phoneN++ % 99), 2)}`;
  const email = (given: string, family: string, domain = "example.com") => {
    const b = `${ascii(given)}.${ascii(family)}`;
    let e = `${b}@${domain}`, i = 2;
    while (usedEmails.has(e)) e = `${b}${i++}@${domain}`;
    usedEmails.add(e);
    return e;
  };
  const person = (id: string, role: User["roles"][number]["role"], given: string, family: string, extra: Partial<User> = {}): User => {
    const mail = email(given, family, role === "teacher" ? "demo-school.example.com" : "example.com");
    return {
      sourcedId: id, status: "active", dateLastModified: BASE_DATE, enabledUser: true,
      username: mail, givenName: given, familyName: family, email: mail,
      roles: [{ roleType: "primary", role, org: orgRef }], agents: [], ...extra,
    };
  };

  // Teachers: one homeroom teacher per grade and four specials teachers.
  const teachers: User[] = [];
  const homeroomTeacher = new Map<string, User>();
  MOCK_GRADES.forEach((g, i) => {
    const t = person(`tch-${pad(i + 1, 2)}`, "teacher", f.person.firstName("female"), f.person.lastName(), { identifier: `T${pad(i + 1, 3)}` });
    teachers.push(t); homeroomTeacher.set(g, t);
  });
  const specialsTeacher = new Map<string, User>();
  SPECIALS.forEach((s, i) => {
    const t = person(`tch-${pad(MOCK_GRADES.length + i + 1, 2)}`, "teacher", f.person.firstName(), f.person.lastName(), { identifier: `T${pad(MOCK_GRADES.length + i + 1, 3)}` });
    teachers.push(t); specialsTeacher.set(s, t);
  });

  // Courses and classes: a homeroom per grade; specials for grades 1 to 8.
  const courses: Course[] = [];
  const classes: Class[] = [];
  const course = (id: string, title: string, grades: string[], subjects: string[]) => {
    courses.push({ sourcedId: id, status: "active", dateLastModified: BASE_DATE, title, courseCode: id.toUpperCase(), grades, subjects, org: orgRef });
    return ref("course", id);
  };
  for (const g of MOCK_GRADES) {
    classes.push({
      sourcedId: `cls-hr-${g}`, status: "active", dateLastModified: BASE_DATE, title: `${gradeTitle(g)} Homeroom`,
      classCode: `HR-${g}`, classType: "homeroom", location: `Room ${100 + MOCK_GRADES.indexOf(g) + 1}`,
      grades: [g], subjects: ["Homeroom"], course: course(`crs-hr-${g}`, `${gradeTitle(g)} Homeroom`, [g], ["Homeroom"]),
      school: orgRef, terms: [yearRef],
    });
  }
  for (const s of SPECIALS) {
    const code = ascii(s).slice(0, 4);
    const c = course(`crs-${code}`, s, MOCK_GRADES.filter((g) => /^\d/.test(g)), [s]);
    for (const g of MOCK_GRADES.filter((x) => /^\d/.test(x))) {
      classes.push({
        sourcedId: `cls-${code}-${g}`, status: "active", dateLastModified: BASE_DATE, title: `${s} ${gradeTitle(g)}`,
        classCode: `${code.toUpperCase()}-${g}`, classType: "scheduled", grades: [g], subjects: [s], course: c, school: orgRef, terms: [yearRef],
      });
    }
  }

  // Households: parents and their children.
  const parents: User[] = [];
  const students: User[] = [];
  let pN = 0, sN = 0;
  const addParent = (household: string, given: string, family: string, role: "parent" | "guardian" | "relative" = "parent") => {
    const p = person(`par-${pad(++pN)}`, role, given, family, { phone: phone(), metadata: { [HOUSEHOLD_KEY]: household } });
    parents.push(p); return p;
  };
  const link = (s: User, p: User) => { s.agents.push(ref("user", p.sourcedId)); p.agents.push(ref("user", s.sourcedId)); };
  const total = familyCount + (round >= 1 ? 1 : 0);
  let sharedDone = false;
  for (let i = 1; i <= total; i++) {
    const household = `fam-${pad(i)}`;
    const last = f.person.lastName();
    const kind = f.helpers.weightedArrayElement([
      { weight: 70, value: "two" }, { weight: 15, value: "two-names" }, { weight: 12, value: "single" }, { weight: 3, value: "guardian" },
    ]);
    const adults: User[] = [];
    if (kind === "guardian") adults.push(addParent(household, f.person.firstName(), last, "guardian"));
    else {
      adults.push(addParent(household, f.person.firstName("female"), last));
      if (kind === "two") adults.push(addParent(household, f.person.firstName("male"), last));
      if (kind === "two-names") adults.push(addParent(household, f.person.firstName("male"), f.person.lastName()));
    }
    const kids = f.helpers.weightedArrayElement([{ weight: 45, value: 1 }, { weight: 40, value: 2 }, { weight: 15, value: 3 }]);
    const grades = f.helpers.arrayElements([...MOCK_GRADES], kids).sort((a, b) => MOCK_GRADES.indexOf(a) - MOCK_GRADES.indexOf(b));
    for (const g of grades) {
      const n = ++sN;
      const s = person(`stu-${pad(n)}`, "student", f.person.firstName(), last, { grades: [g], identifier: `S${pad(n, 5)}` });
      delete s.email; // young students have no school email here
      s.username = `stu${pad(n)}`;
      if (f.number.int({ min: 1, max: 10 }) === 1) s.preferredFirstName = f.person.firstName();
      students.push(s);
      for (const a of adults) link(s, a);
    }
    // One child with parents in two households (shared custody).
    if (!sharedDone && kind === "single" && i < familyCount) {
      sharedDone = true;
      const other = addParent(`fam-${pad(i)}b`, f.person.firstName("male"), last);
      link(students[students.length - 1], other);
    }
  }

  // Enrollments: each student in their grade's homeroom (and specials from grade 1);
  // each teacher as the primary teacher of their classes.
  const enrollments: Enrollment[] = [];
  let eN = 0;
  const enroll = (u: User, c: Class, role: Enrollment["role"], primary?: boolean) => enrollments.push({
    sourcedId: `enr-${pad(++eN, 5)}`, status: "active", dateLastModified: BASE_DATE, role, ...(primary === undefined ? {} : { primary }),
    user: ref("user", u.sourcedId), class: ref("class", c.sourcedId), school: orgRef, beginDate: year.startDate, endDate: year.endDate,
  });
  for (const c of classes) {
    const g = c.grades![0];
    const t = c.classType === "homeroom" ? homeroomTeacher.get(g)! : specialsTeacher.get(c.subjects![0])!;
    enroll(t, c, "teacher", true);
  }
  const studentClasses = (s: User) => classes.filter((c) => c.grades![0] === s.grades![0]);
  for (const s of students) for (const c of studentClasses(s)) enroll(s, c, "student");

  // Later rounds: a withdrawn student and a grade change.
  if (round >= 1) {
    const gone = students[1];
    gone.status = "tobedeleted"; gone.dateLastModified = changedOn(round);
    for (const e of enrollments) if (e.user.sourcedId === gone.sourcedId) { e.status = "tobedeleted"; e.dateLastModified = changedOn(round); }
    const mover = students.find((s, i) => i > 1 && s.grades![0] !== "08")!;
    const next = MOCK_GRADES[MOCK_GRADES.indexOf(mover.grades![0] as never) + 1];
    for (const e of enrollments) if (e.user.sourcedId === mover.sourcedId) { e.status = "tobedeleted"; e.dateLastModified = changedOn(round); }
    mover.grades = [next]; mover.dateLastModified = changedOn(round);
    for (const c of studentClasses(mover)) enroll(mover, c, "student");
  }

  return { school, sessions: [year], courses, students, teachers, parents, classes, enrollments };
}

export class MockAdapter implements RosterSource {
  readonly kind = "mock" as const;
  private data: MockData;
  constructor(cfg: MockConfig = {}) { this.data = generateMockData(cfg); }
  /** The whole data set (for the test OneRoster server). */
  all() { return this.data; }
  async getSchool() { return this.data.school; }
  async getAcademicSessions() { return this.data.sessions; }
  async getStudents() { return this.data.students; }
  async getTeachers() { return this.data.teachers; }
  async getParents() { return this.data.parents; }
  async getClasses() { return this.data.classes; }
  async getEnrollments() { return this.data.enrollments; }
}
