// "To sign": permission slips, contracts and agreements waiting for the family.
// For now only the place in the menu and an empty page: signing is a later step,
// and may come from FACTS (web forms) instead of being built here.
import { html } from "../../lib/pages";
import { loadPortal, schoolSlug } from "../../lib/portal";
import { renderSchoolPage } from "../../lib/render";
import { withTheme } from "../../lib/theme";

export const dynamic = "force-dynamic";

const BODY = `<div class="ap-empty">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16"/><path d="M14.5 4.5l5 5L9 20H4v-5z"/></svg>
  <h2>Nothing waiting for your signature</h2>
  <p>When the school sends a field trip permission slip, a contract or an agreement, it appears here and you can sign it on your phone.</p>
</div>`;

export async function GET() {
  const { school, links, contacts } = await loadPortal(await schoolSlug());
  const page = { title: "To sign", summary: "Permission slips, contracts and agreements from the school.", body: BODY, headings: 0 };
  return html(withTheme(renderSchoolPage(school, links, contacts, page, "to-sign")));
}
