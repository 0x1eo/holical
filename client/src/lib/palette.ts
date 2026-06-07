export type Rgb = [number, number, number];
export const STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type Stop = (typeof STOPS)[number];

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

export function ramp(hex: string): Record<Stop, Rgb> {
  const base = parseHex(hex) ?? [20, 184, 166];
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

export function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function readableOn(hex: string): '#ffffff' | '#0f172a' {
  const rgb = parseHex(hex);
  if (!rgb) return '#ffffff';
  return luminance(rgb) > 0.45 ? '#0f172a' : '#ffffff';
}

const channels = (rgb: Rgb) => rgb.join(' ');

export function rampVars(hex: string, name: 'brand' | 'accent'): Record<string, string> {
  const r = ramp(hex);
  const vars: Record<string, string> = {};
  for (const stop of STOPS) vars[`--${name}-${stop}`] = channels(r[stop]);
  const on = parseHex(readableOn(hex))!;
  vars[`--${name}-on`] = channels(on);
  return vars;
}
