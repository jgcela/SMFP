// GET /s/<code>/api/app/v1/volunteer — the school's volunteer opportunities of
// the active year, with spots left and whether this family signed up.
import { activeYear, appJson, appLink, appUrl, moduleOff, requireAppFamily } from "../../../../../lib/app-api";
import { db } from "../../../../../lib/db";
import { todayIn } from "../../../../../lib/my-family";
import { schoolSlug } from "../../../../../lib/portal";
import { KINDS, spotsLeft, whenLabel } from "../../../../../lib/volunteer";
import { loadOpportunities } from "../../../../../lib/volunteer-db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  if (!y.modules.includes("volunteer")) return moduleOff();
  const origin = new URL(req.url).origin;
  const today = todayIn(y.timezone || "UTC");
  const [[page], opps, mine] = await Promise.all([
    db()<{ title: string; lead: string; intro: string }[]>`
      select volunteer_title as title, volunteer_lead as lead, volunteer_intro_html as intro from school_years where id = ${y.id}`,
    loadOpportunities(y.id),
    db()<{ id: number }[]>`select opportunity_id as id from volunteer_signups where family_id = ${r.family.id}`,
  ]);
  const signed = new Set(mine.map((m) => m.id));
  return appJson({
    title: page?.title ?? "", lead: page?.lead ?? "", introHtml: page?.intro ?? "",
    kinds: Object.entries(KINDS).map(([key, label]) => ({ key, label })),
    opportunities: opps.map((o) => ({
      id: o.id, kind: o.kind, title: o.title, organizer: o.organizer, area: o.area, description: o.description, location: o.location,
      date: o.eventDate, startTime: o.startTime, endTime: o.endTime, when: whenLabel(o), who: o.whoText,
      spots: o.spots, spotsLeft: spotsLeft(o),
      contact: { name: o.contactName, email: o.contactEmail, phone: o.contactPhone },
      detailsTitle: o.detailsTitle, details: o.details,
      links: (o.links ?? []).map((l) => ({ label: l.label, link: appLink(l.href, origin, slug) })),
      flyerUrl: o.flyer ? appUrl(o.flyer, origin, slug) : "",
      canSignUp: o.portalSignup && !(o.eventDate && o.eventDate < today),
      signedUp: signed.has(o.id),
    })),
  });
}
