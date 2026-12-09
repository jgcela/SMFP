// Dates come from the server as "YYYY-MM-DD" (school days, no time zone).
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => at(iso).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });

export const dayNum = (iso: string) => fmt(iso, { day: 'numeric' });
export const monShort = (iso: string) => fmt(iso, { month: 'short' }).toUpperCase();
export const weekday = (iso: string) => fmt(iso, { weekday: 'short' });
export const longDate = (iso: string) => fmt(iso, { weekday: 'long', month: 'long', day: 'numeric' });
export const monthTitle = (iso: string) => fmt(iso, { month: 'long', year: 'numeric' });
export const range = (from: string, to?: string | null) =>
  !to || to === from ? fmt(from, { weekday: 'short', month: 'short', day: 'numeric' }) : `${fmt(from, { month: 'short', day: 'numeric' })} – ${fmt(to, { month: 'short', day: 'numeric' })}`;

/** "18:30" -> "6:30 PM" */
export function time12(t: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function isoOf(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const dateOf = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
