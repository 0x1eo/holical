<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api';
import ThemeToggle from '../components/ThemeToggle.vue';

const email = ref('');
const sent = ref(false);
const busy = ref(false);

async function submit() {
  busy.value = true;
  try {
    await api.forgotPassword(email.value);
    sent.value = true;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950 relative overflow-hidden">
    <!-- Decorative background -->
    <div class="absolute inset-0 z-0 pointer-events-none opacity-20 dark:opacity-10" aria-hidden="true">
      <div class="absolute top-[-10%] right-[-10%] w-96 h-96 bg-brand-400 rounded-full blur-[120px]"></div>
      <div class="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-accent-500 rounded-full blur-[120px]"></div>
    </div>

    <div class="absolute top-8 right-8 z-20">
      <ThemeToggle />
    </div>

    <div class="w-full max-w-md relative z-10">
      <div class="mb-8 text-center">
        <RouterLink :to="{ name: 'dashboard' }" class="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-8 rounded-xl px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30">
          <svg class="w-8 h-8 text-brand-600" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 5.5 7v7.4C5.5 20.5 9.8 25.1 16 26.7c6.2-1.6 10.5-6.2 10.5-12.3V7L16 3Z" fill="currentColor" />
            <path d="M11 16.2l3.4 3.4L21 12.8" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>Holi<span class="text-brand-600">Cal</span></span>
        </RouterLink>
      </div>

      <div class="card p-8 sm:p-10 shadow-soft">
        <p class="eyebrow mb-1">Account recovery</p>
        <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">Reset password</h1>
        <p class="text-slate-500 dark:text-slate-400 mb-8" v-if="!sent">Enter your email and we'll send a reset link.</p>

        <div v-if="sent" class="notice notice-success mb-6 flex items-start gap-3" role="status">
          <svg class="w-5 h-5 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <span>If that email exists, a reset link is on its way.</span>
        </div>

        <form v-if="!sent" class="space-y-6" @submit.prevent="submit">
          <div class="space-y-1.5">
            <label class="label" for="reset-email">Email address</label>
            <input id="reset-email" v-model="email" class="input" type="email" required placeholder="name@company.com" />
          </div>
          <button class="btn btn-primary w-full !py-3" :disabled="busy">
            <span v-if="busy" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" aria-hidden="true"></span>
            {{ busy ? 'Sending…' : 'Send reset link' }}
          </button>
        </form>

        <div class="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 text-center">
          <RouterLink class="text-sm font-bold text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400 transition-colors inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 rounded-lg px-2 py-1" :to="{ name: 'login' }">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
            Back to sign in
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>
