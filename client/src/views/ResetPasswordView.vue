<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { api } from '../api';
import ThemeToggle from '../components/ThemeToggle.vue';

const route = useRoute();
const router = useRouter();
const token = String(route.query.token ?? '');
const password = ref('');
const error = ref('');
const busy = ref(false);

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    await api.resetPassword(token, password.value);
    router.push({ name: 'login', query: { reset: '1' } });
  } catch (e: any) {
    error.value = e?.message ?? 'Could not reset password.';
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
      <div class="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-brand-600 rounded-full blur-[120px]"></div>
    </div>

    <div class="absolute top-8 right-8 z-20">
      <ThemeToggle />
    </div>

    <div class="w-full max-w-md relative z-10">
      <div class="mb-8 text-center">
        <RouterLink :to="{ name: 'dashboard' }" class="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-8">
          <svg class="w-8 h-8 text-brand-600" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 5.5 7v7.4C5.5 20.5 9.8 25.1 16 26.7c6.2-1.6 10.5-6.2 10.5-12.3V7L16 3Z" fill="currentColor" />
            <path d="M11 16.2l3.4 3.4L21 12.8" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>Holi<span class="text-brand-600">Cal</span></span>
        </RouterLink>
      </div>

      <div class="card p-8 sm:p-10">
        <h2 class="text-2xl font-extrabold text-slate-900 dark:text-white mb-2">Set new password</h2>
        <p class="text-slate-500 dark:text-slate-400 mb-8">Choose a secure password for your account.</p>
        
        <div v-if="!token" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 mb-6 flex items-start gap-3">
          <svg class="w-5 h-5 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>Missing reset token. Please check your email link.</span>
        </div>

        <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 mb-6 flex items-start gap-3">
          <svg class="w-5 h-5 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{{ error }}</span>
        </div>

        <form class="space-y-6" @submit.prevent="submit">
          <div class="space-y-1.5">
            <label class="label">New password</label>
            <input v-model="password" class="input" type="password" minlength="6" required placeholder="••••••••" />
          </div>
          <button class="btn btn-primary w-full py-3" :disabled="busy || !token">
            <span v-if="busy" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" aria-hidden="true"></span>
            {{ busy ? 'Saving…' : 'Set password' }}
          </button>
        </form>

        <div class="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 text-center">
          <RouterLink class="text-sm font-bold text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400 transition-colors flex items-center justify-center gap-2" :to="{ name: 'login' }">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
            Back to sign in
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>
