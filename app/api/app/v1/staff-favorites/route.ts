// GET /s/<code>/api/app/v1/staff-favorites — the staff cards of the active year
// (only approved families see them, like the website), with a photo link that
// works for one hour. No health data is kept on the cards (step 6c).
import { activeYear, appJson, appUrl, moduleOff, requireAppFamily } from "../../../../../lib/app-api";
import { db } from "../../../../../lib/db";
import { schoolSlug } from "../../../../../lib/portal";
import { loadStaffCards, loadStaffPage } from "../../../../../lib/staff-favorites-db";
import { getStorage } from "../../../../../lib/storage";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  if (!y.modules.includes("staff_favorites")) return moduleOff();
  const origin = new URL(req.url).origin;
  const [page, cards, keys] = await Promise.all([
    loadStaffPage(y.id),
    loadStaffCards(y.id),
    db()<{ id: number; key: string }[]>`select id, photo_key as key from staff_favorites where year_id = ${y.id} and photo_key is not null and not hidden`,
  ]);
  const keyOf = new Map(keys.map((k) => [k.id, k.key]));
  const photo = async (id: number) => {
    const key = keyOf.get(id);
    const ext = (/\.([a-z0-9]+)$/i.exec(key ?? "")?.[1] ?? "").toLowerCase();
    if (!key || !TYPES[ext]) return "";
    try {
      return await getStorage().signedGetUrl(key, { fileName: `photo.${ext}`, contentType: TYPES[ext], inline: true, expiresIn: 3600 });
    } catch {
      return "";
    }
  };
  return appJson({
    title: page.title, lead: page.lead, introHtml: page.intro,
    teams: page.teams,
    staff: await Promise.all(cards.map(async (c) => ({
      id: c.id, team: c.team, name: c.name, role: c.role, photoUrl: c.photo ? await photo(c.id) : "",
      favorites: c.favorites, wishlistUrl: c.wishlistHref ? appUrl(c.wishlistHref, origin, slug) : "",
    }))),
  });
}
