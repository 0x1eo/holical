import { reactive } from 'vue';
import { rampVars } from '../lib/palette';

export const DEFAULT_BRAND = '#2552a0';
export const DEFAULT_ACCENT = '#0e7490';

// Build-time product metadata. Distinct from `branding.name`, which is the
// runtime company name an admin sets. The software itself is authored by AUTHOR
// and distributed under LICENSE, independent of whichever company deploys it.
export const PRODUCT_NAME = 'HoliCal';
export const AUTHOR = '0x1eo';
export const LICENSE = 'MIT License';
export const REPO_URL = 'https://github.com/0x1eo/holical';
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;

interface BrandingState {
  brand: string;
  accent: string;
  name: string;
  loaded: boolean;
}

export const branding = reactive<BrandingState>({
  brand: DEFAULT_BRAND,
  accent: DEFAULT_ACCENT,
  name: PRODUCT_NAME,
  loaded: false,
});

export function applyBranding(brand: string, accent: string) {
  branding.brand = brand;
  branding.accent = accent;
  const root = document.documentElement;
  const vars = { ...rampVars(brand, 'brand'), ...rampVars(accent, 'accent') };
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}

export async function initBranding() {
  try {
    const res = await fetch('/api/branding', { credentials: 'same-origin' });
    if (!res.ok) return;
    const data = (await res.json()) as {
      brand_color?: string;
      accent_color?: string;
      name?: string;
    };
    applyBranding(data.brand_color ?? DEFAULT_BRAND, data.accent_color ?? DEFAULT_ACCENT);
    if (data.name) {
      branding.name = data.name;
      document.title = `${PRODUCT_NAME} - ${data.name}`;
    }
  } catch {
    /* keep CSS defaults */
  } finally {
    branding.loaded = true;
  }
}
