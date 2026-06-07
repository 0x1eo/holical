/** @type {import('tailwindcss').Config} */

// brand + accent are driven by CSS custom properties so admins can recolour the
// whole app at runtime (see src/lib/palette.ts and src/stores/branding.ts).
// Channels are space-separated RGB so `/<alpha-value>` modifiers keep working.
const cssVarScale = (name) =>
  Object.fromEntries(
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((s) => [
      s,
      `rgb(var(--${name}-${s}) / <alpha-value>)`,
    ]),
  );

export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  darkMode: ['selector', '[data-theme="dark"]'], // Match existing theme logic
  theme: {
    extend: {
      colors: {
        brand: {
          ...cssVarScale('brand'),
          // Readable foreground for solid brand fills (white or near-black).
          on: 'rgb(var(--brand-on) / <alpha-value>)',
        },
        accent: {
          ...cssVarScale('accent'),
          on: 'rgb(var(--accent-on) / <alpha-value>)',
        },
        slate: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.5rem',
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(0, 0, 0, 0.05), 0 2px 10px -2px rgba(0, 0, 0, 0.03)',
        'soft-lg': '0 10px 30px -5px rgba(0, 0, 0, 0.05), 0 5px 15px -5px rgba(0, 0, 0, 0.03)',
        'brand': '0 8px 24px -6px rgb(var(--brand-600) / 0.45)',
      }
    },
  },
  plugins: [],
}
