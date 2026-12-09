// Shared pieces of the API the phone apps use (/s/<code>/api/app/v1/...).
// The school always comes from the address, exactly like the website (proxy.ts).
// The app sends its session as "Authorization: Bearer <token>" (lib/auth.ts);
// every rule about who may see what is the same one the website uses (lib/).
// Version 1 of the apps is for families only.
import { headers } from "next/headers";
import { auth } from "./auth";
import { db } from "./db";
import { familyOfUser, STATUS_MESSAGE, type Family } from "./family";
import publicFiles from "./public-files.json";

const BUNDLED = new Set<string>(publicFiles as string[]);

const NO_STORE = { "Cache-Control": "private, no-store" };

export function appJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

export type AppError = "missing" | "too-many" | "wrong" | "not-family" | "status" | "signed-out" | "bad-request";

export function appError(code: AppError, message: string, status: number, extra: Record<string, unknown> = {}) {
  return appJson({ error: { code, message, ...extra } }, status);
}

// Sessions of the app last 30 days since the family last used it (decided
// 2026-12-09); the website's stay at 12 hours (lib/auth.ts). Only sessions
// created by the app's sign-in start with more than 12 hours, so only those
// are ever extended here.
export const APP_SESSION_DAYS = 30;
const WEB_SESSION_MS = 12 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function makeAppSession(token: string) {
  const raw = token.split(".")[0];
  await db()`update auth_session set expires_at = now() + make_interval(days => ${APP_SESSION_DAYS}) where token = ${raw}`;
}

async function keepAppSessionAlive(session: { token: string; expiresAt: Date | string }) {
  const left = new Date(session.expiresAt).getTime() - Date.now();
  // Extended at most once a day, so not every request writes to the database.
  if (left > WEB_SESSION_MS && left < APP_SESSION_DAYS * DAY_MS - DAY_MS) {
    await db()`update auth_session set expires_at = now() + make_interval(days => ${APP_SESSION_DAYS}) where token = ${session.token}`;
  }
}

/** Bodies must be JSON: a web page on another site cannot send that without asking first. */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return null;
  try {
    const b = await req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * The signed-in family of this school, or the error response to send.
 * A family the school has not approved (or has turned off) gets no data, even
 * with a session that is still valid.
 */
export async function requireAppFamily(): Promise<{ family: Family; response?: never } | { family?: never; response: Response }> {
  const s = await auth().api.getSession({ headers: await headers() }).catch(() => null);
  if (!s?.user) return { response: appError("signed-out", "Your session has ended. Sign in again.", 401) };
  const family = await familyOfUser(s.user.id);
  if (!family) return { response: appError("not-family", "This account is not a family account of this school.", 403) };
  if (family.status !== "approved") return { response: appError("status", STATUS_MESSAGE[family.status], 403, { status: family.status }) };
  await keepAppSessionAlive(s.session);
  return { family };
}

/** The active school year of the family's school (every list the app shows belongs to it). */
export async function activeYear(schoolId: number) {
  const [y] = await db()<{ id: number; timezone: string; modules: string[] }[]>`
    select y.id, s.timezone, y.modules from schools s join school_years y on y.school_id = s.id and y.status = 'active'
    where s.id = ${schoolId}`;
  return y ?? null;
}

export const moduleOff = () => appJson({ error: { code: "module-off", message: "The school does not use this section." } }, 404);
export const notFoundJson = (what = "Not found.") => appJson({ error: { code: "not-found", message: what } }, 404);

/**
 * A full address for something the portal writes relative to the school
 * ("assets/x.pdf", "volunteer", "/logo.png"). Files bundled with the code are
 * served at their plain address; everything else lives under /s/<code>/.
 */
export function appUrl(u: string, origin: string, slug: string): string {
  const h = u.trim();
  if (!h) return "";
  if (/^(https?:|mailto:|tel:)/i.test(h)) return h;
  if (h.startsWith("//")) return `https:${h}`;
  if (h.startsWith("/s/")) return `${origin}${h}`;
  const local = h.replace(/^\/+/, "");
  let file = local.split(/[?#]/)[0];
  try {
    file = decodeURIComponent(file);
  } catch {}
  return BUNDLED.has(file) ? `${origin}/${local}` : `${origin}/s/${slug}/${local}`;
}

/**
 * A link of the school as the app needs it: a full address, and for an
 * uploaded document ("doc/12") its id, because the app opens those through
 * /api/app/v1/documents/<id> (a signed, short-lived link to the file).
 */
export type AppLink = { url: string; documentId?: number; external: boolean };
export function appLink(href: string, origin: string, slug: string): AppLink {
  const doc = /^\/?(?:s\/[a-z0-9-]+\/)?doc\/(\d+)$/.exec(href.trim());
  if (doc) return { url: `${origin}/s/${slug}/doc/${doc[1]}`, documentId: Number(doc[1]), external: false };
  const url = appUrl(href, origin, slug);
  return { url, external: !url.startsWith(`${origin}/`) };
}
