// Family portal as an app (2026-12-17): a side menu on a computer and a tab bar
// at the bottom of a phone, on every public page of a school (home, calendar,
// documents, to sign, Volunteer, Staff favorites, Wishlists, text pages).
// Written into each page by lib/render.ts ({{app.shell}}); public/app-shell.js
// fills in the signed-in family and sends "#calendar"-style links to their page.
// Addresses start with "/" so forSchool() puts them under /s/<code>/.
import type { Link } from "./portal";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const ICONS: Record<string, string> = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  documents: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  "to-sign": '<path d="M4 20h16"/><path d="M14.5 4.5l5 5L9 20H4v-5z"/>',
  family: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M16 14.2c2.9.2 5 2.6 5 5.8"/>',
  contact: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  volunteer: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>',
  wishlists: '<rect x="3" y="8" width="18" height="5"/><path d="M5 13v8h14v-8M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
  favorites: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4l-5.5 2.9 1-6.2L3 9.7l6.2-.9z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  page: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const icon = (k: string) => `<svg class="ap-ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] ?? ICONS.page}</svg>`;

/** The pages every family uses, in the order of the menu and of the phone's tab bar. */
export const APP_PAGES = [
  { key: "home", href: "/", label: "Home" },
  { key: "calendar", href: "/calendar", label: "Calendar" },
  { key: "documents", href: "/documents", label: "Documents" },
  { key: "to-sign", href: "/to-sign", label: "To sign" },
  { key: "family", href: "/family", label: "My family" },
] as const;
export type AppPage = (typeof APP_PAGES)[number]["key"];

const extraIcon = (href: string) =>
  /volunteer/i.test(href) ? "volunteer" : /wishlist/i.test(href) ? "wishlists" : /favorite/i.test(href) ? "favorites" : /messenger/i.test(href) ? "mail" : "page";
const pathOf = (href: string) => href.replace(/^\//, "").split(/[?#]/)[0];

/**
 * The side menu and the tab bar. `active` is one of APP_PAGES or the address of
 * another page of the school ("volunteer", "pages/handbook").
 * The school's own pages (the "top" links that stay on the portal) go under
 * "Get involved"; links to other websites stay in the thin bar above the header.
 */
export function appShell(links: Link[], active: string, school: { name: string; logo: string }) {
  const cur = (on: boolean) => (on ? ' aria-current="page"' : "");
  const extra = links.filter((l) => l.placement === "top" && !/^(https?:)?\/\//i.test(l.href));
  const main = APP_PAGES.map(
    (p) => `      <a href="${p.href}" data-ap="${p.key}"${cur(p.key === active)}>${icon(p.key)}<span>${p.label}</span></a>\n`,
  ).join("");
  const more = extra
    .map((l) => `      <a href="/${esc(l.href.replace(/^\//, ""))}"${cur(pathOf(l.href) === active)}>${icon(extraIcon(l.href))}<span>${esc(l.label)}</span></a>\n`)
    .join("");
  const tabs = APP_PAGES.map(
    (p) => `    <a href="${p.href}" data-ap="${p.key}"${cur(p.key === active)}>${icon(p.key)}<span>${p.label}</span></a>\n`,
  ).join("");
  return `<aside class="ap-side" aria-label="Family portal">
  <a class="ap-brand" href="/"><img src="${esc(school.logo)}" alt="${esc(school.name)} — Family portal home"></a>
  <a class="ap-fam" href="/family" data-ap-fam>${icon("user")}<span><b>Family sign-in</b><small>See your family's page</small></span></a>
  <nav class="ap-nav" aria-label="Family portal">
${main}${more ? `      <p class="ap-h">Get involved</p>\n${more}` : ""}      <a href="/#contact" data-ap="contact">${icon("contact")}<span>Contact the office</span></a>
  </nav>
</aside>
<nav class="ap-tabs" aria-label="Family portal">
${tabs}</nav>
`;
}
