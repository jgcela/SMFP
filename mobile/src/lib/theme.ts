// The app takes the school's own colours (schools.panel_theme on the server),
// the same ones as its private panels on the website.
import { useSession } from './session';
import type { Colors } from './types';

export const FALLBACK: Colors = {
  page: '#F3F4F6', surface: '#FFFFFF', ink: '#1F2937', text: '#1F2937', muted: '#4B5563',
  line: '#E5E7EB', soft: '#E5E7EB', accent: '#1F2937', link: '#1D4ED8',
};

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Black or white, whichever reads better on a fill. */
export const onColor = (fill: string) => (lum(fill) > 0.4 ? '#111111' : '#FFFFFF');

export function useColors(): Colors & { onAccent: string; onInk: string } {
  const c = useSession().school?.colors ?? FALLBACK;
  return { ...c, onAccent: onColor(c.accent), onInk: onColor(c.ink) };
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { card: 20, pill: 999, field: 12 };
