// GET /s/<code>/api/app/v1/documents/<id> — a link to an uploaded document of
// the active year that works for 10 minutes (private storage, R2).
import { activeYear, appJson, notFoundJson, requireAppFamily } from "../../../../../../lib/app-api";
import { db } from "../../../../../../lib/db";
import { getStorage } from "../../../../../../lib/storage";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return notFoundJson("This document does not exist.");
  const y = await activeYear(r.family.schoolId);
  if (!y) return notFoundJson("School not found.");
  const [d] = await db()<{ title: string; file_key: string; file_name: string; content_type: string }[]>`
    select title, file_key, file_name, content_type from documents
    where id = ${id} and school_id = ${r.family.schoolId} and year_id = ${y.id} and file_key is not null`;
  if (!d) return notFoundJson("This document does not exist.");
  try {
    const url = await getStorage().signedGetUrl(d.file_key, { fileName: d.file_name, contentType: d.content_type, inline: true, expiresIn: 600 });
    return appJson({ title: d.title, fileName: d.file_name, contentType: d.content_type, url, expiresIn: 600 });
  } catch {
    return appJson({ error: { code: "unavailable", message: "This document is not available right now." } }, 503);
  }
}
