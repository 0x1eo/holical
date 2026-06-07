<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router';
import ThemeToggle from './components/ThemeToggle.vue';
import { auth, logout } from './stores/auth';
import { branding, PRODUCT_NAME } from './stores/branding';

const route = useRoute();
const router = useRouter();
const year = new Date().getFullYear();

const showShell = computed(
  () => !!auth.user && !['login', 'forgot', 'reset'].includes(route.name as string),
);
const isAdmin = computed(() => !!auth.user?.is_admin);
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
          <svg class="w-8 h-8 text-brand-600 dark:text-brand-400 transition-transform duration-200 group-hover:scale-105" viewBox="0 0 32 32" aria-hidden="true">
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
        <button class="btn btn-ghost !py-1.5 !px-3 !text-sm" @click="onLogout">Sign out</button>
      </div>
    </div>
  </header>

  <main id="main" tabindex="-1" class="flex-grow w-full focus:outline-none" :class="{ 'max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12': showShell }">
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
        <svg class="w-4 h-4 text-brand-600 dark:text-brand-400" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 3 5.5 7v7.4C5.5 20.5 9.8 25.1 16 26.7c6.2-1.6 10.5-6.2 10.5-12.3V7L16 3Z" fill="currentColor" />
          <path d="M11 16.2l3.4 3.4L21 12.8" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="font-semibold text-slate-600 dark:text-slate-400">© {{ year }} {{ branding.name }}</span>
      </div>
      <p class="text-slate-500 dark:text-slate-400">{{ PRODUCT_NAME }} · Leave &amp; absence management</p>
    </div>
  </footer>
</template>

<style>
</style>
