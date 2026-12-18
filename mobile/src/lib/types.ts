// Shapes of the API's answers (see docs/app-api.md).
export type Colors = {
  page: string; surface: string; ink: string; text: string; muted: string; line: string; soft: string; accent: string; link: string;
};
export type School = { slug: string; name: string; shortName: string; city: string; region: string; logoUrl: string; markUrl: string; colors: Colors };
export type Family = { id: number; name: string; email: string };
export type AppLink = { url: string; documentId?: number; external: boolean };
export type Pill = { bg: string; fg: string };

export type AppEvent = {
  date: string; endDate: string | null; time: string | null; category: string; categoryLabel: string;
  title: string; details: string; badges: string[]; link: AppLink | null;
};
export type Doc = { title: string; meta: string; description: string; kind: string; addedOn: string | null; link: AppLink };
export type QuickLink = { placement: string; label: string; shortLabel: string; link: AppLink };

export type Home = {
  today: string;
  alert: { kind: 'notice' | 'no-school'; message: string; linkLabel: string; link: AppLink | null; date?: string; endDate?: string | null } | null;
  upcoming: AppEvent[];
  popularDocuments: Doc[];
  quickLinks: QuickLink[];
};
export type Calendar = {
  timezone: string;
  categories: { key: string; label: string; color: Pill | null }[];
  events: AppEvent[];
  pdf: { label: string; url: string } | null;
};
export type Documents = { groups: { key: string; name: string; description: string; items: Doc[] }[] };
export type Choice = { key: string; label: string };
export type Sent = {
  id: number; kind: 'absence' | 'request'; kindLabel: string; category: string; categoryLabel: string; childName: string;
  dateFrom: string; dateTo: string; dates: string; message: string; status: string; statusLabel: string; sentAt: string; changedAt: string;
};
export type MyFamily = {
  family: Family & { parentNames: string; phone: string; contact2Name: string; contact2Phone: string; contact2Relation: string };
  children: { id: number; name: string; grade: string; teacher: string }[];
  sent: Sent[];
  choices: { absenceReasons: Choice[]; requestTypes: Choice[] };
  today: string;
};
export type Volunteer = {
  title: string; lead: string;
  opportunities: {
    id: number; kind: string; title: string; organizer: string; area: string; description: string; location: string; when: string; who: string;
    spots: number | null; spotsLeft: number | null; contact: { name: string; email: string; phone: string };
    details: string; links: { label: string; link: AppLink }[]; flyerUrl: string; canSignUp: boolean; signedUp: boolean;
  }[];
};
export type StaffFavorites = {
  title: string; lead: string; teams: { key: string; label: string }[];
  staff: { id: number; team: string; name: string; role: string; photoUrl: string; favorites: { label: string; value: string }[]; wishlistUrl: string }[];
};
export type Wishlists = {
  title: string; lead: string; groups: { key: string; label: string }[];
  wishlists: { id: number; name: string; classText: string; group: string; storeUrl: string }[];
};
export type Contact = {
  office: { name: string; phone: string; phoneHref: string; email: string; hours: string; address: string; mapsUrl: string };
  people: { name: string; role: string; email: string }[];
  links: QuickLink[];
};
