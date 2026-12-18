// GET /s/<code>/api/app/v1/documents — Family documents of the active year, by
// group. Uploaded files carry their id: the app opens them through
// /api/app/v1/documents/<id>, which gives a link that works for 10 minutes.
import { activeYear, appJson, requireAppFamily } from "../../../../../lib/app-api";
import { loadDocuments } from "../../../../../lib/app-content";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  const { groups } = await loadDocuments(y.id, new URL(req.url).origin, slug);
  return appJson({ groups });
}
