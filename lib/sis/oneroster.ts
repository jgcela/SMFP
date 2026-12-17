// OneRoster 1.2 Rostering records, as the standard's REST API returns them
// (https://www.imsglobal.org/spec/oneroster/v1p2). Only the fields the portal
// reads or that a test server needs. Every source of school data (demo data,
// a OneRoster server, later FACTS) is turned into these shapes, so the rest of
// the portal never depends on where the data came from.

export type Status = "active" | "tobedeleted";

/** Reference to another record ("GUIDRef" in the standard). */
export type Ref = { href: string; sourcedId: string; type: "org" | "user" | "class" | "course" | "academicSession" };

type Base = {
  sourcedId: string;
  status: Status;
  dateLastModified: string;           // ISO 8601
  metadata?: Record<string, unknown>; // extensions (see HOUSEHOLD_KEY)
};

export type Org = Base & { name: string; type: "school" | "district" | "local" | "state" | "national"; identifier?: string };

export type AcademicSession = Base & {
  title: string; type: "schoolYear" | "term" | "semester" | "gradingPeriod";
  startDate: string; endDate: string; schoolYear: string; // "2027" for 2026–27
};

export type RoleName = "student" | "teacher" | "parent" | "guardian" | "relative" | "administrator" | "aide";
export type UserRole = { roleType: "primary" | "secondary"; role: RoleName; org: Ref };

export type User = Base & {
  enabledUser: boolean;
  username: string;
  givenName: string;
  familyName: string;
  middleName?: string;
  preferredFirstName?: string;
  roles: UserRole[];
  agents: Ref[];          // student -> parents/guardians, parent -> students
  email?: string;
  phone?: string;
  sms?: string;
  grades?: string[];      // CEDS codes: "PR", "PK", "KG", "01".."12"
  identifier?: string;    // the school's own id for the person
};

export type Course = Base & { title: string; courseCode?: string; grades?: string[]; subjects?: string[]; org: Ref };

export type Class = Base & {
  title: string; classCode?: string; classType: "homeroom" | "scheduled";
  location?: string; grades?: string[]; subjects?: string[];
  course: Ref; school: Ref; terms: Ref[];
};

export type Enrollment = Base & {
  role: "student" | "teacher" | "administrator" | "proctor" | "aide" | "guardian" | "parent";
  primary?: boolean;
  user: Ref; class: Ref; school: Ref;
  beginDate?: string; endDate?: string;
};

/**
 * OneRoster has no "family". A source may say which household a parent lives in
 * through this metadata key (FACTS has a Family ID; the demo data uses it too).
 * Without it, parents who share children are put in one household.
 */
export const HOUSEHOLD_KEY = "famitenly.householdId";

export const ref = (type: Ref["type"], sourcedId: string): Ref => {
  const path: Record<Ref["type"], string> = { org: "orgs", user: "users", class: "classes", course: "courses", academicSession: "academicSessions" };
  return { href: `/ims/oneroster/rostering/v1p2/${path[type]}/${sourcedId}`, sourcedId, type };
};

export const hasRole = (u: User, ...roles: RoleName[]) => u.roles.some((r) => roles.includes(r.role));
