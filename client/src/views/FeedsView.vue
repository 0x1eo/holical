<script setup lang="ts">
import { onActivated, ref } from 'vue';
import { api, type Feed } from '../api';

const feeds = ref<Feed[]>([]);
const teamDepts = ref<{ id: number; name: string }[]>([]);
const teamDept = ref(''); // '' = all visible teams
const copied = ref<number | null>(null);

async function load() {
  const [f, d] = await Promise.all([api.feeds(), api.teamDepartments()]);
  feeds.value = f.feeds;
  teamDepts.value = d.departments;
}
async function add(type: 'calendar' | 'teamview') {
  const dept = type === 'teamview' && teamDept.value ? Number(teamDept.value) : undefined;
  await api.createFeed(type, undefined, dept);
  await load();
}
function deptName(id: number | null): string | null {
  if (id == null) return null;
  return teamDepts.value.find((d) => d.id === id)?.name ?? null;
}
async function remove(id: number) {
  await api.deleteFeed(id);
  await load();
}
async function copy(f: Feed) {
  await navigator.clipboard?.writeText(f.url);
  copied.value = f.id;
  setTimeout(() => (copied.value = null), 1500);
}
onActivated(load);
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="eyebrow mb-1">Calendar feeds</p>
      <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">Subscribe in your calendar</h1>
      <p class="text-slate-500 dark:text-slate-400 mt-2 max-w-2xl">
        Keep time off in sync with the calendar app you already use every day.
      </p>
    </header>

    <div class="card space-y-6">
      <div class="flex items-start gap-4">
        <div class="hidden sm:flex w-11 h-11 shrink-0 rounded-2xl bg-brand-50 dark:bg-brand-500/15 items-center justify-center text-brand-600 dark:text-brand-300">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <p class="text-slate-500 dark:text-slate-400 max-w-2xl">
          Add a private iCal link to Google Calendar, Outlook or Apple Calendar to see time off automatically in your preferred calendar app.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <button class="btn btn-primary" @click="add('calendar')">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
          My time off feed
        </button>
        <button class="btn btn-accent" @click="add('teamview')">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
          Team feed
        </button>
        <select v-if="teamDepts.length > 1" v-model="teamDept" aria-label="Team feed scope" class="input !py-2 !px-3 !w-44 !text-sm font-semibold">
          <option value="">All teams</option>
          <option v-for="d in teamDepts" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
        </select>
      </div>
    </div>

    <div class="card space-y-6">
      <h3 class="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Your active feeds</h3>
      <div v-if="!feeds.length" class="py-12 text-center space-y-4">
        <div class="w-14 h-14 bg-brand-50 dark:bg-brand-500/10 rounded-2xl flex items-center justify-center mx-auto text-brand-500 dark:text-brand-400">
          <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <p class="text-sm text-slate-500 dark:text-slate-400">No feeds yet. Create one above to get started.</p>
      </div>

      <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="f in feeds" :key="f.id" class="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-4 group">
          <span class="badge self-start sm:self-auto" :class="f.feed_type === 'teamview' ? 'badge-accent' : 'badge-brand'">
            {{ f.feed_type === 'teamview' ? (deptName(f.department_id) ?? 'Team') : 'Personal' }}
          </span>
          <code class="flex-grow min-w-0 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 px-3 py-2 rounded-xl text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
            {{ f.url }}
          </code>
          <div class="flex items-center gap-2 shrink-0">
            <button class="btn btn-ghost !py-1.5 !px-3 !text-xs font-bold uppercase tracking-widest" :class="copied === f.id ? '!text-emerald-600 dark:!text-emerald-400 !border-emerald-200 dark:!border-emerald-900/40' : ''" @click="copy(f)">
              {{ copied === f.id ? 'Copied!' : 'Copy' }}
            </button>
            <button class="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-200 dark:hover:border-red-900/40 transition-all opacity-0 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500/30" @click="remove(f.id)" aria-label="Delete feed" title="Delete">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
