<script setup lang="ts">
import { useTheme } from '../composables/useTheme';
const { theme, toggle } = useTheme();
</script>

<template>
  <button
    class="theme-toggle"
    :aria-label="theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
    :title="theme === 'dark' ? 'Light mode' : 'Dark mode'"
    @click="toggle"
  >
    <span class="track">
      <span class="thumb" :class="theme">
        <svg v-if="theme === 'dark'" viewBox="0 0 24 24" width="14" height="14">
          <path
            fill="currentColor"
            d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"
          />
        </svg>
        <svg v-else viewBox="0 0 24 24" width="14" height="14">
          <circle cx="12" cy="12" r="4.2" fill="currentColor" />
          <g stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" />
          </g>
        </svg>
      </span>
    </span>
  </button>
</template>

<style scoped>
.theme-toggle {
  background: transparent;
  border: none;
  padding: 0;
  cursor: pointer;
}
.track {
  display: flex;
  width: 58px;
  height: 30px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border-strong);
  padding: 3px;
  transition: background-color 0.4s var(--ease);
}
.thumb {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  color: #fff8ef;
  background: var(--accent);
  transition: transform 0.4s var(--ease), background-color 0.4s var(--ease);
}
.thumb.dark {
  transform: translateX(28px);
}
</style>
