// POST /s/<code>/api/app/v1/family/absences {childId, dateFrom, dateTo?, reason, note?}
// — tells the school a child will be absent. Same rules as the website.
import { appError, appJson, readJson, requireAppFamily } from "../../../../../../lib/app-api";
import { sendAbsenceFor } from "../../../../../../lib/family-submissions";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const body = await readJson(req);
  if (!body) return appError("bad-request", "Send the form as JSON.", 400);
  const res = await sendAbsenceFor(r.family, body);
  if (res.error) return appJson({ error: { code: "invalid", message: res.error, field: res.field ? res.field.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()) : null } }, 422);
  return appJson({ ok: true, message: res.ok }, 201);
}
