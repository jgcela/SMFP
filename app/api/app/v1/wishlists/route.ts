// GET /s/<code>/api/app/v1/wishlists — the teachers' wishlists of the active
// year (only approved families see them, like the website). The items live in
// each teacher's store list, opened from its link (step 6d).
import { activeYear, appJson, moduleOff, requireAppFamily } from "../../../../../lib/app-api";
import { loadWishlistPage, loadWishlists } from "../../../../../lib/wishlists-db";

export const dynamic = "force-dynamic";

export async function GET() {
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  if (!y.modules.includes("wishlists")) return moduleOff();
  const [page, lists] = await Promise.all([loadWishlistPage(y.id), loadWishlists(y.id)]);
  return appJson({
    title: page.title, lead: page.lead, introHtml: page.intro, groups: page.groups,
    wishlists: lists.map((w) => ({ id: w.id, staffId: w.staffId, name: w.name, classText: w.classText, group: w.grp, storeUrl: w.storeUrl })),
  });
}
