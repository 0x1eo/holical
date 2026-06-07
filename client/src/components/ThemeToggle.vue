<script setup lang="ts">
import { useTheme } from '../composables/useTheme';
const { theme, toggle } = useTheme();
</script>

<template>
  <button
    class="relative inline-flex items-center h-8 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500/20 bg-slate-200 dark:bg-slate-800"
    :aria-label="theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
    :title="theme === 'dark' ? 'Light mode' : 'Dark mode'"
    @click="toggle"
  >
    <span
      aria-hidden="true"
      :class="theme === 'dark' ? 'translate-x-6' : 'translate-x-0'"
      class="pointer-events-none flex items-center justify-center h-6 w-6 transform rounded-full bg-white dark:bg-slate-900 shadow ring-0 transition duration-300 ease-in-out text-slate-500 dark:text-brand-400"
    >
      <svg v-if="theme === 'dark'" viewBox="0 0 24 24" class="w-4 h-4" fill="currentColor">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
      <svg v-else viewBox="0 0 24 24" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
        <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" />
      </svg>
    </span>
  </button>
</template>
