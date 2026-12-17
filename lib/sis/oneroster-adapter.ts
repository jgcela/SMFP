// Reads a school's roster from any OneRoster 1.2 server (REST, JSON).
// Settings live in schools.sis_config (not secret):
//   { "baseUrl": "https://…/ims/oneroster/rostering/v1p2", "schoolId": "<org sourcedId>",
//     "tokenUrl": "https://…/token" }
// The client id and secret are NOT stored in the database: they come from the
// server's environment as SIS_<SCHOOL CODE>_CLIENT_ID and SIS_<SCHOOL CODE>_CLIENT_SECRET
// (code in capitals, dashes as underscores). Without them, requests go without a token
// (fine for a local test server). OAuth 2 client credentials, as OneRoster 1.2 requires.
import type { RosterSource } from "./adapter";
import { hasRole, type AcademicSession, type Class, type Enrollment, type Org, type User } from "./oneroster";

export type OneRosterConfig = { baseUrl: string; schoolId: string; tokenUrl?: string; scope?: string; clientId?: string; clientSecret?: string; pageSize?: number };

// Read-only rostering, parents included. A server may ask for another scope: set "scope" in the settings.
const SCOPE = "https://purl.imsglobal.org/spec/or/v1p2/scope/roster.readonly";
const MAX_PAGES = 200;

export class OneRosterAdapter implements RosterSource {
  readonly kind = "oneroster" as const;
  private token: { value: string; until: number } | null = null;
  private parentsCache: Promise<User[]> | null = null;
  constructor(private cfg: OneRosterConfig, private fetchImpl: typeof fetch = fetch) {
    if (!/^https?:\/\//.test(cfg.baseUrl ?? "")) throw new Error("OneRoster: baseUrl is missing.");
    if (!cfg.schoolId) throw new Error("OneRoster: schoolId is missing.");
  }

  private tokenRequest: Promise<{ value: string; until: number }> | null = null;
  private async auth(): Promise<Record<string, string>> {
    const { tokenUrl, clientId, clientSecret } = this.cfg;
    if (!tokenUrl || !clientId || !clientSecret) return {};
    if (!this.token || this.token.until <= Date.now() + 30_000) {
      // One token request at a time, shared by the requests running in parallel.
      this.tokenRequest ??= (async () => {
        const res = await this.fetchImpl(tokenUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}` },
          body: new URLSearchParams({ grant_type: "client_credentials", scope: this.cfg.scope || SCOPE }),
        });
        if (!res.ok) throw new Error(`OneRoster: the token request failed (${res.status}).`);
        const j = (await res.json()) as { access_token?: string; expires_in?: number };
        if (!j.access_token) throw new Error("OneRoster: the token answer has no access_token.");
        return { value: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 };
      })().finally(() => { this.tokenRequest = null; });
      this.token = await this.tokenRequest;
    }
    return { Authorization: `Bearer ${this.token.value}` };
  }

  private async get<T>(path: string): Promise<T> {
    const url = `${this.cfg.baseUrl.replace(/\/+$/, "")}${path}`;
    const res = await this.fetchImpl(url, { headers: { Accept: "application/json", ...(await this.auth()) } });
    if (!res.ok) throw new Error(`OneRoster: ${path.split("?")[0]} answered ${res.status}.`);
    return (await res.json()) as T;
  }

  /** Every page of a collection (limit/offset, stops on a short page or X-Total-Count). */
  private async list<T>(path: string, key: string): Promise<T[]> {
    const size = this.cfg.pageSize ?? 100;
    const out: T[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const sep = path.includes("?") ? "&" : "?";
      const url = `${this.cfg.baseUrl.replace(/\/+$/, "")}${path}${sep}limit=${size}&offset=${page * size}`;
      const res = await this.fetchImpl(url, { headers: { Accept: "application/json", ...(await this.auth()) } });
      if (!res.ok) throw new Error(`OneRoster: ${path.split("?")[0]} answered ${res.status}.`);
      const items = ((await res.json()) as Record<string, T[]>)[key] ?? [];
      out.push(...items);
      const total = Number(res.headers.get("x-total-count"));
      if (items.length < size || (Number.isFinite(total) && total > 0 && out.length >= total)) return out;
    }
    throw new Error(`OneRoster: ${path} has more than ${MAX_PAGES} pages.`);
  }

  private school = () => `/schools/${encodeURIComponent(this.cfg.schoolId)}`;
  async getSchool() { return (await this.get<{ org: Org }>(this.school())).org; }
  async getAcademicSessions() { return this.list<AcademicSession>("/academicSessions", "academicSessions"); }
  async getStudents() { return this.list<User>(`${this.school()}/students`, "users"); }
  async getTeachers() { return this.list<User>(`${this.school()}/teachers`, "users"); }
  async getClasses() { return this.list<Class>(`${this.school()}/classes`, "classes"); }
  async getEnrollments() { return this.list<Enrollment>(`${this.school()}/enrollments`, "enrollments"); }
  /** OneRoster has no "parents of a school" endpoint: users with a parent role who are agents of this school's students. */
  getParents() {
    this.parentsCache ??= (async () => {
      const [students, users] = await Promise.all([this.getStudents(), this.list<User>("/users", "users")]);
      const wanted = new Set(students.flatMap((s) => s.agents.map((a) => a.sourcedId)));
      return users.filter((u) => wanted.has(u.sourcedId) && hasRole(u, "parent", "guardian", "relative"));
    })();
    return this.parentsCache;
  }
}
