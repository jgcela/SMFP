// GET /s/<code>/api/app/v1/me — who is signed in and the school's look, so the
// app can paint itself in the school's colours (schools.panel_theme of the
// active year). Approved families of this school only.
import { appJson, requireAppFamily } from "../../../../../lib/app-api";
import { db } from "../../../../../lib/db";
import { readPanelTheme } from "../../../../../lib/panel-theme";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

export async function GET() {
  const slug = await schoolSlug();
  const r = await requireAppFamily();
  if (r.response) return r.response;
  const f = r.family;
  const [s] = await db()<{ name: string; logo_url: string; panel_theme: unknown; label: string; modules: string[] }[]>`
    select s.name, y.logo_url, y.panel_theme, y.label, y.modules
    from schools s join school_years y on y.school_id = s.id and y.status = 'active'
    where s.id = ${f.schoolId} and s.slug = ${slug}`;
  if (!s) return appJson({ error: { code: "not-found", message: "School not found." } }, 404);
  const t = readPanelTheme(s.panel_theme, s.name);
  return appJson({
    family: { id: f.id, name: f.name, email: f.email },
    school: {
      slug, name: s.name, shortName: t.shortName, logoUrl: s.logo_url, markUrl: t.markUrl,
      colors: t.colors, schoolYear: s.label, modules: s.modules,
    },
  });
}
