// POST   /s/<code>/api/app/v1/volunteer/<id> — sign the family up.
// DELETE /s/<code>/api/app/v1/volunteer/<id> — cancel the family's sign-up.
// Same rules as the website (lib/volunteer-db.ts changeSignup): a spot is never
// given twice, past dates are closed.
import { activeYear, appJson, moduleOff, notFoundJson, requireAppFamily } from "../../../../../../lib/app-api";
import { todayIn } from "../../../../../../lib/my-family";
import { changeSignup, SIGNUP_MESSAGE } from "../../../../../../lib/volunteer-db";

export const dynamic = "force-dynamic";

const STATUS = { joined: 200, left: 200, already: 200, not_in: 200, full: 409, closed: 409, gone: 404 } as const;

async function change(ctx: { params: Promise<{ id: string }> }, join: boolean) {
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return notFoundJson("This opportunity does not exist.");
  const y = await activeYear(r.family.schoolId);
  if (!y) return notFoundJson("School not found.");
  if (!y.modules.includes("volunteer")) return moduleOff();
  const res = await changeSignup(r.family.schoolId, y.id, r.family.id, id, join, todayIn(y.timezone || "UTC"));
  const m = SIGNUP_MESSAGE[res];
  const status = STATUS[res];
  if (status >= 400) return appJson({ error: { code: res, message: m.text } }, status);
  return appJson({ ok: true, result: res, message: m.text, signedUp: res === "joined" || res === "already" }, status);
}

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return change(ctx, true);
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return change(ctx, false);
}
