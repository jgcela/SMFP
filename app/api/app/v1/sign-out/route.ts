// POST /s/<code>/api/app/v1/sign-out — ends the session the app sends
// (Authorization: Bearer <token>). Always answers OK, also if it had already ended.
import { headers } from "next/headers";
import { appJson } from "../../../../../lib/app-api";
import { auth } from "../../../../../lib/auth";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

export async function POST() {
  await schoolSlug();
  try {
    await auth().api.signOut({ headers: await headers() });
  } catch {
    // already signed out
  }
  return appJson({ ok: true });
}
