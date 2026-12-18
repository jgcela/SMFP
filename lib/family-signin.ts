// Checks a family's email and password BEFORE any session is created, so a
// family that is not approved never gets one. Used by the website's sign-in
// form (app/family/actions.ts) and by the phone apps (app/api/app/v1/sign-in).
// Same limit as the staff sign-in: 8 failures per email and per address in 15 minutes.
import { auth } from "./auth";
import { familyOfUser, STATUS_MESSAGE, type Family } from "./family";
import { clearFailures, recordFailure, tooManyFailures } from "./staff";

export type FamilyCheck =
  | { ok: true; family: Family }
  | { ok: false; reason: "missing" | "too-many" | "wrong" | "not-family"; error: string }
  | { ok: false; reason: "status"; status: Exclude<Family["status"], "approved">; error: string };

export async function checkFamilyPassword(emailRaw: string, passwordRaw: string, ip: string): Promise<FamilyCheck> {
  const email = emailRaw.trim().toLowerCase().slice(0, 200);
  const password = passwordRaw.slice(0, 200);
  if (!email || !password) return { ok: false, reason: "missing", error: "Enter your email and password." };
  const keys = [`email:${email}`, `ip:${ip}`];
  for (const k of keys) if (await tooManyFailures(k)) return { ok: false, reason: "too-many", error: "Too many attempts. Wait 15 minutes and try again." };

  const ctx = await auth().$context;
  const found = await ctx.internalAdapter.findUserByEmail(email, { includeAccounts: true });
  const hash = found?.accounts.find((a) => a.providerId === "credential")?.password;
  const ok = hash ? await ctx.password.verify({ hash, password }) : false;
  if (!found || !ok) {
    for (const k of keys) await recordFailure(k);
    return { ok: false, reason: "wrong", error: "Email or password is incorrect." };
  }
  await clearFailures(keys[0]);
  const family = await familyOfUser(found.user.id);
  if (!family) return { ok: false, reason: "not-family", error: "This account is not a family account of this school. Staff sign in at /admin." };
  if (family.status !== "approved") return { ok: false, reason: "status", status: family.status, error: STATUS_MESSAGE[family.status] };
  return { ok: true, family };
}

/** The address the request came from (Vercel sets x-forwarded-for). */
export function ipOf(h: Headers) {
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}
