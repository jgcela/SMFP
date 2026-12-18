// GET /s/<code>/api/app/v1/contact — how to reach the school (office phone,
// email, hours, address), the people to write to, and the school's other links
// (parish website, FACTS...).
import { activeYear, appJson, requireAppFamily } from "../../../../../lib/app-api";
import { loadLinks } from "../../../../../lib/app-content";
import { mapsHref } from "../../../../../lib/contact";
import { db } from "../../../../../lib/db";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  const origin = new URL(req.url).origin;
  const [[o], people, links] = await Promise.all([
    db()<{ name: string; phone_display: string; phone_href: string; email: string; office_hours: string; address: string }[]>`
      select s.name, y.phone_display, y.phone_href, y.email, y.office_hours, y.address
      from school_years y join schools s on s.id = y.school_id where y.id = ${y.id}`,
    db()<{ name: string; role: string; email: string }[]>`
      select name, role, email from contact_people where year_id = ${y.id} order by sort_order, id`,
    loadLinks(y.id, origin, slug, ["top", "facts"]),
  ]);
  return appJson({
    office: {
      name: o?.name ?? "", phone: o?.phone_display ?? "", phoneHref: o?.phone_href ?? "", email: o?.email ?? "",
      hours: o?.office_hours ?? "", address: o?.address ?? "", mapsUrl: o?.address ? mapsHref(o.address) : "",
    },
    people,
    links,
  });
}
