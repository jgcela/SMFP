// GET /s/<code>/api/app/v1/home — the app's first screen: the school's notice of
// today (or, like the portal, the next no-school day within its alert days),
// the next two weeks of the calendar, the most used documents and the quick links.
import { activeYear, appJson, appLink, requireAppFamily, type AppLink } from "../../../../../lib/app-api";
import { loadDocuments, loadEvents, loadLinks } from "../../../../../lib/app-content";
import { db } from "../../../../../lib/db";
import { todayIn } from "../../../../../lib/my-family";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  const origin = new URL(req.url).origin;
  const tz = y.timezone || "UTC";
  const today = todayIn(tz);
  const [cfg] = await db()<{ alert_days: number }[]>`select notice_auto_days as alert_days from school_years where id = ${y.id}`;
  const alertDays = Math.max(0, cfg?.alert_days ?? 0);
  const two = todayIn(tz, 14);
  const [[notice], events, docs, links] = await Promise.all([
    db()<{ message: string; link_label: string; link_href: string }[]>`
      select message, link_label, link_href from notices
      where year_id = ${y.id} and is_active and (show_from is null or show_from <= ${today}) and (show_until is null or show_until >= ${today})
      order by created_at desc, id desc limit 1`,
    loadEvents(y.id, origin, slug, { from: today, to: todayIn(tz, Math.max(14, alertDays)) }),
    loadDocuments(y.id, origin, slug),
    loadLinks(y.id, origin, slug, ["popular"]),
  ]);
  type Alert = { kind: "notice" | "no-school"; message: string; linkLabel: string; link: AppLink | null; date?: string; endDate?: string | null };
  let alert: Alert | null = null;
  if (notice) {
    alert = { kind: "notice", message: notice.message, linkLabel: notice.link_label, link: notice.link_href ? appLink(notice.link_href, origin, slug) : null };
  } else if (alertDays > 0) {
    const until = todayIn(tz, alertDays);
    const soon = events.find((e) => e.category === "noclasses" && e.date >= today && e.date <= until);
    if (soon) alert = { kind: "no-school", message: soon.title, linkLabel: "", link: null, date: soon.date, endDate: soon.endDate };
  }
  return appJson({ today, alert, upcoming: events.filter((e) => e.date <= two), popularDocuments: docs.popular, quickLinks: links });
}
