// GET /s/<code>/api/app/v1/calendar[?from=YYYY-MM-DD&to=YYYY-MM-DD] — the
// school's calendar of the active year (all of it, or the days asked for), with
// the colour of each category from the school's theme.
import { activeYear, appError, appJson, requireAppFamily } from "../../../../../lib/app-api";
import { loadEvents } from "../../../../../lib/app-content";
import { db } from "../../../../../lib/db";
import { CATEGORY_LABEL } from "../../../../../lib/events";
import { readPanelTheme } from "../../../../../lib/panel-theme";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const y = await activeYear(r.family.schoolId);
  if (!y) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  const q = new URL(req.url).searchParams;
  const from = q.get("from") ?? undefined;
  const to = q.get("to") ?? undefined;
  if ((from && !ISO.test(from)) || (to && !ISO.test(to))) return appError("bad-request", "Dates must look like 2026-09-01.", 400);
  const origin = new URL(req.url).origin;
  const [[row], events] = await Promise.all([
    db()<{ name: string; panel_theme: unknown; pdf: string; pdf_label: string }[]>`
      select s.name, y.panel_theme, y.calendar_pdf_url as pdf, y.calendar_pdf_label as pdf_label
      from school_years y join schools s on s.id = y.school_id where y.id = ${y.id}`,
    loadEvents(y.id, origin, slug, { from, to }),
  ]);
  const theme = readPanelTheme(row?.panel_theme, row?.name ?? "");
  const categories = Object.entries(CATEGORY_LABEL).map(([key, label]) => ({ key, label, color: theme.categories[key] ?? null }));
  return appJson({ timezone: y.timezone || "UTC", categories, events, pdf: row?.pdf ? { label: row.pdf_label || "Calendar (PDF)", url: new URL(row.pdf, `${origin}/s/${slug}/`).toString() } : null });
}
