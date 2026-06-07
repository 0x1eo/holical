<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <div class="min-h-[60vh] flex items-center justify-center p-6">
    <div class="card shadow-soft-lg w-full max-w-lg flex flex-col items-center text-center px-8 py-12 sm:px-12 sm:py-14">
      <div class="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-50 text-accent-600 dark:bg-accent-500/10 dark:text-accent-400">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="h-8 w-8" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
          <path d="M11 8v3" />
          <path d="M11 14h.01" />
        </svg>
      </div>
      <p class="eyebrow mb-2">Error 404</p>
      <span class="text-[clamp(4.5rem,16vw,9rem)] font-extrabold leading-none tracking-tight text-brand-600 dark:text-brand-500 mb-4 select-none">
        404
      </span>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">
        Page not found
      </h1>
      <p class="text-slate-500 dark:text-slate-400 max-w-md mb-8">
        The page you’re looking for doesn’t exist or has moved.
      </p>
      <RouterLink class="btn btn-primary" :to="{ name: 'dashboard' }">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4" aria-hidden="true">
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M9 22V12h6v10" />
        </svg>
        Back to dashboard
      </RouterLink>
    </div>
  </div>
</template>
