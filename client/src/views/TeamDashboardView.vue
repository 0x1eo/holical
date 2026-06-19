<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';
import { api } from '../api';

const teams = ref<any[]>([]);
const weekStart = ref('');
const weekEnd = ref('');
const selected = ref('');
const loading = ref(true);
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const r = await api.teamOverview();
    teams.value = r.teams;
    weekStart.value = r.weekStart;
    weekEnd.value = r.weekEnd;
  } catch (e: any) {
    error.value = e?.message ?? 'Failed to load.';
  } finally {
    loading.value = false;
  }
}

const filteredTeams = computed(() => {
  if (selected.value === '') return teams.value;
  return teams.value.filter((t) => String(t.department.id) === selected.value);
});

function shortDate(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
function range(a: string, b: string) {
  return a === b ? shortDate(a) : `${shortDate(a)} to ${shortDate(b)}`;
}

onActivated(load);
</script>

<template>
  <div class="space-y-8">
    <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <p class="eyebrow mb-1">Manager</p>
        <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">Team overview</h1>
        <p class="text-slate-500 dark:text-slate-400 mt-1">Allowances and who is away in the week ahead.</p>
      </div>
      <select v-if="teams.length > 1" v-model="selected" aria-label="Filter by team" class="input !py-2 !px-3 !w-48 !text-sm font-semibold">
        <option value="">All teams</option>
        <option v-for="t in teams" :key="t.department.id" :value="String(t.department.id)">{{ t.department.name }}</option>
      </select>
    </header>

    <div v-if="error" class="notice notice-error">{{ error }}</div>

    <div v-if="loading" class="py-12 flex justify-center" role="status" aria-label="Loading">
      <div class="w-8 h-8 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin"></div>
    </div>

    <div v-else-if="!teams.length" class="card flex flex-col items-center justify-center py-16 text-center">
      <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/10 text-brand-500 dark:text-brand-400 mb-3">
        <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      </div>
      <p class="text-slate-500 dark:text-slate-400">No teams to show.</p>
    </div>

    <section v-for="t in filteredTeams" :key="t.department.id" class="card space-y-6">
      <div class="flex items-center gap-3">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">{{ t.department.name }}</h2>
        <span class="badge badge-neutral">{{ t.members.length }} members</span>
      </div>

      <div class="space-y-3">
        <h3 class="text-[0.65rem] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">Away {{ range(weekStart, weekEnd) }}</h3>
        <p v-if="!t.outThisWeek.length" class="text-sm text-slate-500 dark:text-slate-400">Everyone is in this week.</p>
        <ul v-else class="space-y-2">
          <li v-for="l in t.outThisWeek" :key="l.id" class="flex items-center gap-3 text-sm">
            <span class="w-2.5 h-2.5 rounded-sm shrink-0" :style="{ background: l.color }"></span>
            <span class="font-semibold text-slate-700 dark:text-slate-200">{{ l.user_name }}</span>
            <span class="text-slate-400 dark:text-slate-500">{{ l.type_name }}</span>
            <span class="text-slate-500 dark:text-slate-400 ml-auto">{{ range(l.date_start, l.date_end) }}</span>
          </li>
        </ul>
      </div>

      <div class="overflow-x-auto -mx-2 sm:mx-0">
        <table class="w-full text-left border-collapse min-w-[26rem]">
          <thead>
            <tr class="border-b border-slate-100 dark:border-slate-800">
              <th class="px-2 py-2 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Member</th>
              <th class="px-2 py-2 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Allowance</th>
              <th class="px-2 py-2 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Used</th>
              <th class="px-2 py-2 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Remaining</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="m in t.members" :key="m.id">
              <td class="px-2 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">{{ m.name }}</td>
              <td class="px-2 py-2.5 text-sm text-slate-500 dark:text-slate-400 text-right">{{ Number(m.allowance) }}</td>
              <td class="px-2 py-2.5 text-sm text-slate-500 dark:text-slate-400 text-right">{{ Number(m.used) }}</td>
              <td class="px-2 py-2.5 text-sm font-bold text-right" :class="Number(m.remaining) <= 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-200'">{{ Number(m.remaining) }}</td>
            </tr>
            <tr v-if="!t.members.length">
              <td colspan="4" class="px-2 py-4 text-sm text-slate-400 dark:text-slate-500 text-center">No members in this team.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
