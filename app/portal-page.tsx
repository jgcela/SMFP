import type { Metadata } from "next";
import type { AppPage } from "../lib/app-shell";
import { forFamily } from "../lib/audience";
import { loadPortal, schoolSlug } from "../lib/portal";
// Look-and-feel option "sunny" (proposal): its font and its overrides, home page only.
import "./portal.css";
import "./looks/sunny.css";
import { renderPortal, schoolDescription, schoolIcon, schoolTitle } from "../lib/render";

// Home, Calendar and Documents are the same page (one set of data, one script,
// public/portal.js); data-view on <body> says which part of it is shown
// (public/theme/spotlight.css, "Family portal as an app").
const TITLES: Partial<Record<AppPage, string>> = { calendar: "Calendar", documents: "Documents" };

export async function portalMetadata(view: AppPage): Promise<Metadata> {
  const { school } = await loadPortal(await schoolSlug());
  const title = schoolTitle(school);
  return { title: TITLES[view] ? `${TITLES[view]} · ${title}` : title, description: schoolDescription(school), icons: schoolIcon(school) };
}

export async function PortalPage({ view }: { view: AppPage }) {
  const { school, links, contacts, data: all } = await loadPortal(await schoolSlug());
  // The grade filter goes here (lib/audience.ts); today every family sees everything.
  const data = forFamily(all);
  // "<" is escaped so no text in the data can close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <body data-view={view}>
      <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: renderPortal(school, links, contacts, view) }} />
      <script dangerouslySetInnerHTML={{ __html: `window.__PORTAL__=${json};` }} />
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <script src="/portal.js" />
      {/* Links to files and other websites open in a new tab. */}
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <script src="/new-tab.js" />
      {/* eslint-disable-next-line @next/next/no-sync-scripts */}
      <script src="/header.js?v=20261217" />
    </body>
  );
}
