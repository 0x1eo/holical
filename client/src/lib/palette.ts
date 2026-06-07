// Derive a full Tailwind-style 50→950 colour ramp from a single hex anchor.
//
// The admin picks one "brand" colour and one "accent" colour; everything else
// (hover/active shades, tints for backgrounds, focus rings) is generated here so
// the UI stays cohesive whatever colours are chosen. Stop 500 is always the
// chosen colour exactly, so primary buttons match the picker precisely.
//
// Colours are emitted as space-separated RGB channels (e.g. "20 184 166") to be
// consumed by Tailwind utilities defined as `rgb(var(--brand-500) / <alpha>)`,
// which keeps opacity modifiers like `bg-brand-500/10` working.

export type Rgb = [number, number, number];
export const STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type Stop = (typeof STOPS)[number];

// How far each stop is mixed toward white (tints, <500) or black (shades, >500).
// 500 is the anchor itself. Tuned to approximate Tailwind's own ramps.
const MIX: Record<Stop, { toward: 'white' | 'black' | 'none'; t: number }> = {
  50: { toward: 'white', t: 0.95 },
  100: { toward: 'white', t: 0.88 },
  200: { toward: 'white', t: 0.74 },
  300: { toward: 'white', t: 0.57 },
  400: { toward: 'white', t: 0.30 },
  500: { toward: 'none', t: 0 },
  600: { toward: 'black', t: 0.13 },
  700: { toward: 'black', t: 0.27 },
  800: { toward: 'black', t: 0.42 },
  900: { toward: 'black', t: 0.55 },
  950: { toward: 'black', t: 0.70 },
};

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

/** Parse `#rgb` or `#rrggbb` into RGB channels. Returns null when malformed. */
export function parseHex(hex: string): Rgb | null {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

export function toHex([r, g, b]: Rgb): string {
  return '#' + [r, g, b].map((c) => clamp(c).toString(16).padStart(2, '0')).join('');
}

function mix(base: Rgb, target: 0 | 255, t: number): Rgb {
  return [
    base[0] + (target - base[0]) * t,
    base[1] + (target - base[1]) * t,
    base[2] + (target - base[2]) * t,
  ].map(clamp) as Rgb;
}

/** Full ramp keyed by stop, each value an `[r, g, b]` channel triple. */
export function ramp(hex: string): Record<Stop, Rgb> {
  const base = parseHex(hex) ?? [20, 184, 166]; // fall back to default teal
  const out = {} as Record<Stop, Rgb>;
  for (const stop of STOPS) {
    const m = MIX[stop];
    out[stop] =
      m.toward === 'none'
        ? base
        : mix(base, m.toward === 'white' ? 255 : 0, m.t);
  }
  return out;
}

/** Relative luminance (0–1), for picking readable foreground colours. */
export function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Black or white text for the best contrast on a given background colour. */
export function readableOn(hex: string): '#ffffff' | '#0f172a' {
  const rgb = parseHex(hex);
  if (!rgb) return '#ffffff';
  return luminance(rgb) > 0.45 ? '#0f172a' : '#ffffff';
}

const channels = (rgb: Rgb) => rgb.join(' ');

/**
 * CSS custom-property map for a ramp, e.g. `{ '--brand-500': '20 184 166', … }`,
 * plus a readable on-colour for solid fills (`--brand-on`).
 */
export function rampVars(hex: string, name: 'brand' | 'accent'): Record<string, string> {
  const r = ramp(hex);
  const vars: Record<string, string> = {};
  for (const stop of STOPS) vars[`--${name}-${stop}`] = channels(r[stop]);
  const on = parseHex(readableOn(hex))!;
  vars[`--${name}-on`] = channels(on);
  return vars;
}
