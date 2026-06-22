<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router';
import ThemeToggle from './components/ThemeToggle.vue';
import BrandLogo from './components/BrandLogo.vue';
import { auth, logout } from './stores/auth';
import { PRODUCT_NAME, AUTHOR, LICENSE, REPO_URL, LICENSE_URL } from './stores/branding';

const route = useRoute();
const router = useRouter();

const showShell = computed(
  () => !!auth.user && !['login', 'forgot', 'reset'].includes(route.name as string),
);
const isAdmin = computed(() => !!auth.user?.is_admin);
const isManager = computed(() => !!auth.user?.is_manager);
// The calendar grid needs room to breathe, so it gets a wider canvas than the
// rest of the app's reading-width pages.
const wide = computed(() => route.name === 'calendar');
const adminOpen = ref(false);
const dropdown = ref<HTMLElement | null>(null);

function onDocClick(e: MouseEvent) {
  if (adminOpen.value && dropdown.value && !dropdown.value.contains(e.target as Node)) {
    adminOpen.value = false;
  }
}
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') adminOpen.value = false;
}
onMounted(() => {
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onKeydown);
});

async function onLogout() {
  await logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <a v-if="showShell" href="#main" class="skip-link">Skip to content</a>
  
  <header v-if="showShell" class="sticky top-0 z-40 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
      <div class="flex items-center gap-8">
        <RouterLink :to="{ name: 'dashboard' }" class="group flex items-center gap-2.5 text-xl font-bold tracking-tight text-slate-900 dark:text-white rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40">
          <BrandLogo class="w-8 h-8 text-brand-600 dark:text-brand-400 transition-transform duration-200 group-hover:scale-105" />
          <span>Holi<span class="text-brand-600 dark:text-brand-400">Cal</span></span>
        </RouterLink>

        <nav class="hidden md:flex items-center gap-1">
          <RouterLink 
            v-for="link in [
              { name: 'dashboard', label: 'Dashboard' },
              { name: 'requests', label: 'Requests' },
              { name: 'calendar', label: 'Calendar' },
              { name: 'team', label: 'Team' },
              { name: 'feeds', label: 'Feeds' }
            ]" 
            :key="link.name"
            :to="{ name: link.name }"
            class="px-3 py-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
            :class="route.name === link.name
              ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200'"
          >
            {{ link.label }}
          </RouterLink>

          <RouterLink
            v-if="isManager"
            :to="{ name: 'team-overview' }"
            class="px-3 py-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
            :class="route.name === 'team-overview'
              ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200'"
          >
            Overview
          </RouterLink>

          <div v-if="isAdmin" ref="dropdown" class="relative">
            <button
              class="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/40"
              :class="adminOpen
                ? 'bg-accent-50 text-accent-700 dark:bg-accent-500/10 dark:text-accent-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900'"
              aria-haspopup="true"
              :aria-expanded="adminOpen"
              @click="adminOpen = !adminOpen"
            >
              Admin
              <svg class="w-3.5 h-3.5 transition-transform duration-200" :class="{ 'rotate-180': adminOpen }" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M6 8l4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <transition name="pop">
              <div v-if="adminOpen" class="absolute top-full left-0 mt-2 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-soft-lg p-1.5 z-50" @click="adminOpen = false">
                <p class="px-3 pt-1.5 pb-2 text-[0.65rem] font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">Administration</p>
                <RouterLink
                  v-for="adminLink in [
                    { name: 'admin-users', label: 'Users' },
                    { name: 'admin-departments', label: 'Departments' },
                    { name: 'admin-leave-types', label: 'Leave types' },
                    { name: 'admin-holidays', label: 'Bank holidays' },
                    { name: 'admin-reports', label: 'Reports' },
                    { name: 'admin-audit', label: 'Audit' },
                    { name: 'admin-settings', label: 'Settings' }
                  ]"
                  :key="adminLink.name"
                  :to="{ name: adminLink.name }"
                  class="block px-3 py-2 rounded-lg text-sm font-semibold transition-colors text-slate-600 hover:bg-accent-50 hover:text-accent-700 dark:text-slate-400 dark:hover:bg-accent-500/10 dark:hover:text-accent-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/40"
                  :class="route.name === adminLink.name ? 'bg-accent-50 text-accent-700 dark:bg-accent-500/10 dark:text-accent-300' : ''"
                >
                  {{ adminLink.label }}
                </RouterLink>
              </div>
            </transition>
          </div>
        </nav>
      </div>

      <div class="flex items-center gap-4">
        <ThemeToggle />
        <div class="hidden sm:flex items-center gap-2.5 pl-4 border-l border-slate-200 dark:border-slate-800">
          <div class="w-9 h-9 rounded-xl bg-brand-600 text-brand-on flex items-center justify-center font-bold text-sm shadow-soft ring-1 ring-inset ring-white/20">
            {{ auth.user?.name.charAt(0) }}
          </div>
          <span class="text-sm font-semibold text-slate-700 dark:text-slate-300">{{ auth.user?.name }}</span>
        </div>
        <button class="btn btn-ghost btn-sm" @click="onLogout">Sign out</button>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1" class="flex-grow w-full focus:outline-none" :class="showShell ? (wide ? 'max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12' : 'max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12') : ''">
    <RouterView v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <keep-alive>
          <component :is="Component" />
        </keep-alive>
      </transition>
    </RouterView>
  </main>

  <footer v-if="showShell" class="mt-auto border-t border-slate-200 dark:border-slate-800">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
      <div class="flex items-center gap-2">
        <BrandLogo class="w-4 h-4 text-brand-600 dark:text-brand-400" />
        <span class="font-semibold text-slate-600 dark:text-slate-400">Built by</span>
        <a
          :href="REPO_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-400 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
          :title="`${AUTHOR} on GitHub`"
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>
          {{ AUTHOR }}
        </a>
        <span class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
        <a
          :href="LICENSE_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
        >{{ LICENSE }}</a>
      </div>
      <p class="flex items-center gap-2 text-slate-500 dark:text-slate-400">
        <span>{{ PRODUCT_NAME }}</span>
        <span class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
        <span>Leave and absence management</span>
      </p>
    </div>
  </footer>
</template>

<style>
</style>
