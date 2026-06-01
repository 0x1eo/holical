import { ref } from 'vue';

export type Theme = 'light' | 'dark';
const KEY = 'holical-theme';

function initial(): Theme {
  const saved = localStorage.getItem(KEY) as Theme | null;
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const theme = ref<Theme>(initial());

function apply(t: Theme) {
  document.documentElement.dataset.theme = t;
}
apply(theme.value);

export function useTheme() {
  function toggle() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark';
    localStorage.setItem(KEY, theme.value);
    apply(theme.value);
  }
  return { theme, toggle };
}
