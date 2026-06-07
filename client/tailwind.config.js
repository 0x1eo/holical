/** @type {import('tailwindcss').Config} */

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
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        brand: {
          ...cssVarScale('brand'),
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
        'xl': '0.625rem',
        '2xl': '0.875rem',
        '3xl': '1.125rem',
      },
      boxShadow: {
        'soft': '0 1px 2px rgba(2, 6, 23, 0.04), 0 1px 3px rgba(2, 6, 23, 0.06)',
        'soft-lg': '0 4px 14px -3px rgba(2, 6, 23, 0.10), 0 2px 6px -2px rgba(2, 6, 23, 0.05)',
        'brand': '0 6px 18px -6px rgb(var(--brand-600) / 0.35)',
      }
    },
  },
  plugins: [],
}
