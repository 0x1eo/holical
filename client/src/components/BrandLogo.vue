<script setup lang="ts">
// The HoliCal mark: a calendar with a friendly smile. Single-colour body
// (inherits the parent's text colour via `currentColor`) with white detailing,
// so it works anywhere a colour class is passed, e.g.
//   <BrandLogo class="w-8 h-8 text-brand-600 dark:text-brand-400" />
//
// Two copies live outside Vue and must be kept in sync if this changes:
//   - the favicon data URI in index.html
//   - the inverted live preview in views/admin/SettingsAdmin.vue
</script>

<template>
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="10.6" y="2.5" width="2.6" height="6.5" rx="1.3" fill="currentColor" />
    <rect x="18.8" y="2.5" width="2.6" height="6.5" rx="1.3" fill="currentColor" />
    <rect x="4.5" y="6" width="23" height="22" rx="5.5" fill="currentColor" />
    <path d="M8 12.2h16" stroke="white" stroke-width="1.6" stroke-linecap="round" />
    <circle cx="12.4" cy="18" r="1.5" fill="white" />
    <circle cx="19.6" cy="18" r="1.5" fill="white" />
    <path d="M12 22.2c1.2 1.8 6.8 1.8 8 0" stroke="white" stroke-width="2" stroke-linecap="round" fill="none" />
  </svg>
</template>
