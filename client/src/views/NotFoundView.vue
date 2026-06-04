<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <div class="min-h-[60vh] flex flex-col items-center justify-center text-center p-6">
    <span class="text-[clamp(5rem,18vw,11rem)] font-extrabold leading-none text-brand-600 dark:text-brand-500 mb-4 select-none">
      404
    </span>
    <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white mb-2">
      Page not found
    </h1>
    <p class="text-slate-500 dark:text-slate-400 max-w-md mb-8">
      The page you’re looking for doesn’t exist or has moved.
    </p>
    <RouterLink class="btn btn-primary" :to="{ name: 'dashboard' }">
      Back to dashboard
    </RouterLink>
  </div>
</template>
