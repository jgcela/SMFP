// POST /s/<code>/api/app/v1/family/details {parentNames, phone, contact2Name?, contact2Phone?, contact2Relation?}
// — saves the family's contact details. Same rules as the website.
import { appError, appJson, readJson, requireAppFamily } from "../../../../../../lib/app-api";
import { saveDetailsFor } from "../../../../../../lib/family-submissions";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const body = await readJson(req);
  if (!body) return appError("bad-request", "Send the form as JSON.", 400);
  const res = await saveDetailsFor(r.family, body);
  if (res.error) return appJson({ error: { code: "invalid", message: res.error, field: res.field ? res.field.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()) : null } }, 422);
  return appJson({ ok: true, message: res.ok }, 200);
}
