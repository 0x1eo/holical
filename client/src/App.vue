<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router';
import ThemeToggle from './components/ThemeToggle.vue';
import { auth, logout } from './stores/auth';

const route = useRoute();
const router = useRouter();

const showShell = computed(
  () => !!auth.user && !['login', 'forgot', 'reset'].includes(route.name as string),
);
const isAdmin = computed(() => !!auth.user?.is_admin);
const adminOpen = ref(false);

async function onLogout() {
  await logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <header v-if="showShell" class="topbar">
    <div class="inner">
      <RouterLink :to="{ name: 'dashboard' }" class="brand">
        <span class="mark" aria-hidden="true"></span>
        <span class="word">Holi<em>Cal</em></span>
      </RouterLink>

      <nav class="nav">
        <RouterLink :to="{ name: 'dashboard' }">Dashboard</RouterLink>
        <RouterLink :to="{ name: 'requests' }">Requests</RouterLink>
        <RouterLink :to="{ name: 'calendar' }">Calendar</RouterLink>
        <RouterLink :to="{ name: 'team' }">Team</RouterLink>
        <RouterLink :to="{ name: 'feeds' }">Feeds</RouterLink>
        <div v-if="isAdmin" class="dropdown" @mouseleave="adminOpen = false">
          <button class="drop-btn" :class="{ open: adminOpen }" @click="adminOpen = !adminOpen">
            Admin ▾
          </button>
          <div v-if="adminOpen" class="drop-menu" @click="adminOpen = false">
            <RouterLink :to="{ name: 'admin-users' }">Users</RouterLink>
            <RouterLink :to="{ name: 'admin-departments' }">Departments</RouterLink>
            <RouterLink :to="{ name: 'admin-leave-types' }">Leave types</RouterLink>
            <RouterLink :to="{ name: 'admin-holidays' }">Bank holidays</RouterLink>
            <RouterLink :to="{ name: 'admin-reports' }">Reports</RouterLink>
            <RouterLink :to="{ name: 'admin-audit' }">Audit</RouterLink>
            <RouterLink :to="{ name: 'admin-settings' }">Settings</RouterLink>
          </div>
        </div>
      </nav>

      <div class="right">
        <ThemeToggle />
        <div class="who" v-if="auth.user">
          <span class="avatar">{{ auth.user.name.charAt(0) }}</span>
          <span class="name">{{ auth.user.name }}</span>
        </div>
        <button class="btn btn--ghost sm" @click="onLogout">Sign out</button>
      </div>
    </div>
  </header>

  <main :class="{ 'with-shell': showShell }">
    <RouterView v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <keep-alive>
          <component :is="Component" />
        </keep-alive>
      </transition>
    </RouterView>
  </main>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: color-mix(in oklab, var(--bg) 82%, transparent);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border);
}
.inner {
  max-width: var(--maxw);
  margin: 0 auto;
  padding: 0.85rem 1.5rem;
  display: flex;
  align-items: center;
  gap: 1.5rem;
}
.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  text-decoration: none;
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}
.brand .word em {
  font-style: italic;
  color: var(--accent);
}
.mark {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: radial-gradient(circle at 32% 30%, var(--accent-soft), var(--accent) 70%);
  box-shadow: 0 0 0 4px color-mix(in oklab, var(--accent) 20%, transparent);
}
.nav {
  display: flex;
  gap: 0.35rem;
  margin-left: 0.5rem;
}
.nav a {
  text-decoration: none;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  font-weight: 600;
  color: var(--ink-soft);
  transition: background-color 0.18s var(--ease), color 0.18s var(--ease);
}
.nav a:hover {
  background: var(--surface-2);
  color: var(--ink);
}
.nav a.router-link-active {
  background: color-mix(in oklab, var(--accent) 16%, transparent);
  color: var(--accent-ink);
}
.dropdown {
  position: relative;
}
.drop-btn {
  border: none;
  background: transparent;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  font-weight: 600;
  color: var(--ink-soft);
  cursor: pointer;
}
.drop-btn:hover,
.drop-btn.open {
  background: var(--surface-2);
  color: var(--ink);
}
.drop-menu {
  position: absolute;
  top: 110%;
  left: 0;
  min-width: 180px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-lg);
  padding: 0.4rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 40;
}
.drop-menu a {
  padding: 0.5rem 0.7rem;
  border-radius: var(--radius-sm);
  text-decoration: none;
  font-weight: 600;
  color: var(--ink-soft);
}
.drop-menu a:hover {
  background: var(--surface-2);
  color: var(--ink);
}
.right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 0.9rem;
}
.who {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.avatar {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-weight: 700;
  background: var(--teal);
  color: #fff;
}
.who .name {
  font-weight: 600;
  font-size: 0.92rem;
}
main {
  flex: 1 1 auto;
  min-height: 0;
  width: 100%;
}
main.with-shell {
  max-width: var(--maxw);
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
}

.fade-enter-active {
  transition: opacity 0.14s var(--ease);
}
.fade-leave-active {
  transition: opacity 0.07s var(--ease);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .who .name {
    display: none;
  }
  .inner {
    gap: 0.75rem;
    padding: 0.7rem 1rem;
  }
}
</style>
