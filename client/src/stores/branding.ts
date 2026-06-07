import { reactive } from 'vue';
import { rampVars } from '../lib/palette';

// Defaults mirror the company table defaults and the :root values baked into
// main.css. Keeping them in sync means the very first paint (before the network
// fetch resolves) already shows the right colours.
export const DEFAULT_BRAND = '#14b8a6';
export const DEFAULT_ACCENT = '#8b5cf6';

interface BrandingState {
  brand: string;
  accent: string;
  loaded: boolean;
}

export const branding = reactive<BrandingState>({
  brand: DEFAULT_BRAND,
  accent: DEFAULT_ACCENT,
  loaded: false,
});

/**
 * Write the derived 50→950 ramps for both colours onto :root as inline custom
 * properties (these win over the stylesheet defaults). Safe to call repeatedly;
 * used both at startup and live from the admin colour picker.
 */
export function applyBranding(brand: string, accent: string) {
  branding.brand = brand;
  branding.accent = accent;
  const root = document.documentElement;
  const vars = { ...rampVars(brand, 'brand'), ...rampVars(accent, 'accent') };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}

/**
 * Fetch the public branding config and apply it. Fire-and-forget at startup;
 * on failure the baked-in CSS defaults remain, so the app is never unstyled.
 */
export async function initBranding() {
  try {
    const res = await fetch('/api/branding', { credentials: 'same-origin' });
    if (!res.ok) return;
    const data = (await res.json()) as { brand_color?: string; accent_color?: string };
    applyBranding(data.brand_color ?? DEFAULT_BRAND, data.accent_color ?? DEFAULT_ACCENT);
  } catch {
    /* keep CSS defaults */
  } finally {
    branding.loaded = true;
  }
}
