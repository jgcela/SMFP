// What the phone apps show of the school (version 1, families only). The same
// rows the portal shows, of the school's active year, shaped for the app.
// Who may ask is checked by the routes (lib/app-api.ts requireAppFamily).
import { appLink, type AppLink } from "./app-api";
import { db } from "./db";
import { CATEGORY_LABEL } from "./events";

export type AppEvent = {
  date: string; endDate: string | null; time: string | null; category: string; categoryLabel: string;
  title: string; details: string; badges: string[]; link: AppLink | null;
};

export async function loadEvents(yearId: number, origin: string, slug: string, range: { from?: string; to?: string } = {}): Promise<AppEvent[]> {
  const sql = db();
  const rows = await sql<{ event_date: string; end_date: string | null; start_time: string | null; category: string; title: string; details: string; badges: string[]; link_url: string }[]>`
    select event_date::text, end_date::text, to_char(start_time, 'HH24:MI') as start_time, category, title, details, badges, link_url
    from events where year_id = ${yearId}
      ${range.from ? sql`and coalesce(end_date, event_date) >= ${range.from}` : sql``}
      ${range.to ? sql`and event_date <= ${range.to}` : sql``}
    order by event_date, sort_order, id`;
  return rows.map((e) => ({
    date: e.event_date, endDate: e.end_date && e.end_date !== e.event_date ? e.end_date : null, time: e.start_time,
    category: e.category, categoryLabel: CATEGORY_LABEL[e.category] ?? e.category,
    title: e.title, details: e.details, badges: e.badges.filter(Boolean), link: e.link_url ? appLink(e.link_url, origin, slug) : null,
  }));
}

export type AppDocument = { title: string; meta: string; description: string; kind: string; addedOn: string | null; link: AppLink };
export type AppDocGroup = { key: string; name: string; description: string; items: AppDocument[] };

export async function loadDocuments(yearId: number, origin: string, slug: string) {
  const sql = db();
  const [cats, docs] = await Promise.all([
    sql<{ id: number; key: string; name: string; description: string }[]>`
      select id, key, name, description from document_categories where year_id = ${yearId} order by sort_order, id`,
    sql<{ category_id: number; title: string; href: string; meta: string; description: string; kind: string; added_on: string | null; most_used_rank: number | null }[]>`
      select category_id, title, href, meta, description, kind, added_on::text, most_used_rank
      from documents where year_id = ${yearId} order by sort_order, id`,
  ]);
  const item = (d: (typeof docs)[number]): AppDocument => ({
    title: d.title, meta: d.meta, description: d.description, kind: d.kind, addedOn: d.added_on, link: appLink(d.href, origin, slug),
  });
  const groups: AppDocGroup[] = cats.map((c) => ({
    key: c.key, name: c.name, description: c.description, items: docs.filter((d) => d.category_id === c.id).map(item),
  }));
  // "Most used" on the home page, in the school's order.
  const known = new Set(cats.map((c) => c.id));
  const popular = docs
    .filter((d) => d.most_used_rank !== null && known.has(d.category_id))
    .sort((a, b) => (a.most_used_rank as number) - (b.most_used_rank as number))
    .map(item);
  return { groups, popular };
}

export type AppQuickLink = { label: string; shortLabel: string; link: AppLink };

export async function loadLinks(yearId: number, origin: string, slug: string, placements: string[]) {
  const rows = await db()<{ placement: string; label: string; short_label: string; href: string }[]>`
    select placement, label, short_label, href from links
    where year_id = ${yearId} and not hidden and placement = any(${placements}) order by sort_order, id`;
  return rows.map((l) => ({ placement: l.placement, label: l.label, shortLabel: l.short_label || l.label, link: appLink(l.href, origin, slug) }));
}
