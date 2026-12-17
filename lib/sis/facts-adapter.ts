// FACTS SIS. Not written yet: FACTS has not given us its API documentation.
// When it does, this class turns FACTS' answers into the OneRoster shapes of
// lib/sis/oneroster.ts (FACTS Family ID -> the household metadata key), and the
// rest of the portal stays the same. Until then, choosing "facts" as a school's
// data source fails with a clear message instead of guessing FACTS' format.
import type { RosterSource } from "./adapter";

export class FactsNotReady extends Error {
  constructor() { super("The FACTS connection is not available yet. Use the FACTS file import in the meantime."); }
}

export class FactsAdapter implements RosterSource {
  readonly kind = "facts" as const;
  private no(): never { throw new FactsNotReady(); }
  async getSchool() { return this.no(); }
  async getAcademicSessions() { return this.no(); }
  async getStudents() { return this.no(); }
  async getTeachers() { return this.no(); }
  async getParents() { return this.no(); }
  async getClasses() { return this.no(); }
  async getEnrollments() { return this.no(); }
}
