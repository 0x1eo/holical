<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { auth, login } from '../stores/auth';
import ThemeToggle from '../components/ThemeToggle.vue';

const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

const route = useRoute();
const router = useRouter();

async function onSubmit() {
  error.value = '';
  busy.value = true;
  try {
    await login(email.value, password.value);
    const redirect = (route.query.redirect as string) || '/';
    router.push(redirect);
  } catch (e: any) {
    error.value = e?.message ?? 'Login failed.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen flex">
    <!-- Left Hero Section (Hidden on small screens) -->
    <aside class="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-slate-50 dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 flex-col p-12 justify-between">
      <!-- Decorative background -->
      <div class="absolute inset-0 z-0 pointer-events-none opacity-20 dark:opacity-10" aria-hidden="true">
        <div class="absolute top-[-10%] right-[-10%] w-96 h-96 bg-brand-400 rounded-full blur-[120px]"></div>
        <div class="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-brand-600 rounded-full blur-[120px]"></div>
      </div>
      
      <div class="relative z-10 flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        <svg class="w-10 h-10 text-brand-600" viewBox="0 0 32 32" aria-hidden="true">
          <path
            d="M16 3 5.5 7v7.4C5.5 20.5 9.8 25.1 16 26.7c6.2-1.6 10.5-6.2 10.5-12.3V7L16 3Z"
            fill="currentColor"
          />
          <path
            d="M11 16.2l3.4 3.4L21 12.8"
            fill="none"
            stroke="white"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>Holi<span class="text-brand-600">Cal</span></span>
      </div>

      <div class="relative z-10 max-w-lg">
        <p class="text-brand-600 font-bold uppercase tracking-widest text-sm mb-4">Leave management</p>
        <h1 class="text-5xl xl:text-6xl font-extrabold text-slate-900 dark:text-white leading-[1.1] mb-6">
          Plan and request<br />your <span class="text-brand-600">time off.</span>
        </h1>
        <p class="text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
          Your team's leave and holiday calendar — annual leave, half-days and birthday leave, costed in working days and routed through your team's approval process.
        </p>
      </div>

      <div class="relative z-10 flex flex-wrap gap-3">
        <div v-for="tag in ['Annual leave', 'Half-day', 'Birthday']" :key="tag" class="px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-soft text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <div class="w-2 h-2 rounded-full" :class="tag === 'Annual leave' ? 'bg-brand-500' : tag === 'Half-day' ? 'bg-emerald-500' : 'bg-purple-500'"></div>
          {{ tag }}
        </div>
      </div>
    </aside>

    <!-- Right Login Section -->
    <main class="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative bg-white dark:bg-slate-950">
      <div class="absolute top-8 right-8">
        <ThemeToggle />
      </div>

      <div class="w-full max-w-md">
        <div class="mb-10 text-center lg:text-left">
          <h2 class="text-3xl font-extrabold text-slate-900 dark:text-white mb-2">Sign in</h2>
          <p class="text-slate-500 dark:text-slate-400">Access your account to manage your time off.</p>
        </div>

        <form class="space-y-6" @submit.prevent="onSubmit">
          <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 flex items-center gap-3">
            <svg class="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            {{ error }}
          </div>

          <div class="space-y-1.5">
            <label for="email" class="label">Email address</label>
            <input id="email" v-model="email" class="input" type="email" autocomplete="username" required placeholder="name@company.com" />
          </div>

          <div class="space-y-1.5">
            <label for="password" class="label">Password</label>
            <input id="password" v-model="password" class="input" type="password" autocomplete="current-password" required placeholder="••••••••" />
          </div>

          <div class="flex items-center justify-between">
            <RouterLink class="text-sm font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 transition-colors" :to="{ name: 'forgot' }">
              Forgot your password?
            </RouterLink>
          </div>

          <button class="btn btn-primary w-full py-3" type="submit" :disabled="busy">
            <span v-if="busy" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" aria-hidden="true"></span>
            {{ busy ? 'Signing in…' : 'Sign in' }}
          </button>

          <template v-if="auth.oidcEnabled">
            <div class="relative flex items-center py-4">
              <div class="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
              <span class="flex-shrink mx-4 text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">or</span>
              <div class="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
            </div>
            
            <a class="btn btn-ghost w-full py-3 flex items-center justify-center gap-3" href="/api/auth/oidc/login">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4 5 3-5 3-5-3 5-3Zm-5 5 5 3 5-3v3l-5 3-5-3v-3Z"/></svg>
              Sign in with SSO
            </a>
          </template>
        </form>
      </div>
    </main>
  </div>
</template>
