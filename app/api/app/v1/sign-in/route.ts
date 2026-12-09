// POST /s/<code>/api/app/v1/sign-in  {"email": "...", "password": "..."}
// Answers {"token": "..."}: the app keeps it in the phone's secure storage and
// sends it as "Authorization: Bearer <token>". The session lasts 30 days since
// last use (lib/app-api.ts). Same checks as the website's
// family sign-in (lib/family-signin.ts): a family that is not approved gets no session.
import { headers } from "next/headers";
import { appError, appJson, makeAppSession, readJson } from "../../../../../lib/app-api";
import { auth } from "../../../../../lib/auth";
import { checkFamilyPassword, ipOf } from "../../../../../lib/family-signin";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

const STATUS = { missing: 400, "too-many": 429, wrong: 401, "not-family": 403, status: 403 } as const;

export async function POST(req: Request) {
  await schoolSlug(); // 404 outside a school's address
  const body = await readJson(req);
  if (!body) return appError("bad-request", "Send the email and password as JSON.", 400);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 200) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  const h = await headers();
  const check = await checkFamilyPassword(email, password, ipOf(h));
  if (!check.ok) return appError(check.reason, check.error, STATUS[check.reason], check.reason === "status" ? { status: check.status } : {});

  let token: string | null = null;
  try {
    const res = await auth().api.signInEmail({ body: { email, password }, headers: h, returnHeaders: true });
    token = res.headers.get("set-auth-token");
  } catch {
    token = null;
  }
  if (!token) return appJson({ error: { code: "server", message: "You could not be signed in. Try again in a moment." } }, 500);
  await makeAppSession(token);
  const f = check.family;
  return appJson({ token, family: { id: f.id, name: f.name, email: f.email } });
}
