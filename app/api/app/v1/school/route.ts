// GET /s/<code>/api/app/v1/school — the first thing the app asks after the
// family types the school's code: does the school exist, its name and look.
// Public (the same name and logo the portal shows to anyone). An unknown or
// suspended code gets a JSON error from proxy.ts.
import { appJson, appUrl, notFoundJson } from "../../../../../lib/app-api";
import { db } from "../../../../../lib/db";
import { readPanelTheme } from "../../../../../lib/panel-theme";
import { schoolSlug } from "../../../../../lib/portal";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = await schoolSlug();
  const [s] = await db()<{ name: string; city: string; region: string; logo_url: string; panel_theme: unknown }[]>`
    select s.name, s.city, s.region, y.logo_url, y.panel_theme
    from schools s join school_years y on y.school_id = s.id and y.status = 'active'
    where s.slug = ${slug} and s.status <> 'suspended'`;
  if (!s) return notFoundJson("There is no school with this code.");
  const t = readPanelTheme(s.panel_theme, s.name);
  const origin = new URL(req.url).origin;
  const abs = (u: string) => appUrl(u, origin, slug);
  return appJson({
    school: { slug, name: s.name, shortName: t.shortName, city: s.city, region: s.region, logoUrl: abs(s.logo_url), markUrl: abs(t.markUrl), colors: t.colors },
  });
}
