<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';

import { api } from '../api';
import { splitDayLeaves, hasAnyLeave, type DaySlots } from '../lib/dayparts';

const cursor = ref(new Date());
const hidden = ref(false);
const members = ref<any[]>([]);
const leaves = ref<any[]>([]);
const holidays = ref<Set<string>>(new Set());
const selectedDept = ref('all');

// The team roster is month-independent, so the set of teams to choose from is
// derived from whichever members the viewer is allowed to see. Members with no
// department fall into an "Unassigned" bucket.
const departmentOptions = computed(() => {
  const seen = new Map<number, string>();
  let hasUnassigned = false;
  for (const m of members.value) {
    if (m.department_id == null) hasUnassigned = true;
    else if (!seen.has(m.department_id)) seen.set(m.department_id, m.department_name ?? `Team ${m.department_id}`);
  }
  const opts = [...seen.entries()]
    .map(([id, name]) => ({ value: String(id), label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  if (hasUnassigned) opts.push({ value: 'none', label: 'Unassigned' });
  return opts;
});

const visibleMembers = computed(() => {
  if (selectedDept.value === 'all') return members.value;
  if (selectedDept.value === 'none') return members.value.filter((m) => m.department_id == null);
  const id = Number(selectedDept.value);
  return members.value.filter((m) => m.department_id === id);
});

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
);

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const todayIso = iso(new Date());

// A day can hold two leaves (a morning and an afternoon half), so each cell
// keeps the full list and splits it into halves at render time.
const leaveLookup = computed(() => {
  const map = new Map<string, any[]>();
  for (const l of leaves.value) {
    const a = new Date(l.date_start + 'T00:00:00');
    const b = new Date(l.date_end + 'T00:00:00');
    for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
      const key = `${l.user_id}:${iso(d)}`;
      const arr = map.get(key);
      if (arr) arr.push(l);
      else map.set(key, [l]);
    }
  }
  return map;
});

const days = computed(() => {
  const y = cursor.value.getFullYear();
  const m = cursor.value.getMonth();
  const n = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => new Date(y, m, i + 1));
});

function isWeekend(d: Date) {
  return d.getDay() === 0 || d.getDay() === 6;
}

interface TeamCell {
  iso: string;
  weekend: boolean;
  today: boolean;
  holiday: boolean;
  slots: DaySlots<any>;
  hasLeave: boolean;
  title: string;
}

const grid = computed(() =>
  visibleMembers.value.map((m) => ({
    member: m,
    cells: days.value.map<TeamCell>((d) => {
      const key = iso(d);
      const slots = splitDayLeaves(leaveLookup.value.get(`${m.id}:${key}`) ?? [], key);
      const hasLeave = hasAnyLeave(slots);
      const parts: string[] = [];
      if (slots.full) parts.push(slots.full.type_name);
      if (slots.am) parts.push(`Morning: ${slots.am.type_name}`);
      if (slots.pm) parts.push(`Afternoon: ${slots.pm.type_name}`);
      const holiday = holidays.value.has(key);
      return {
        iso: key,
        weekend: isWeekend(d),
        today: key === todayIso,
        holiday,
        slots,
        hasLeave,
        title: parts.length ? parts.join(' · ') : holiday ? 'Public holiday' : '',
      };
    }),
  })),
);

async function load() {
  const y = cursor.value.getFullYear();
  const m = cursor.value.getMonth();
  const start = iso(new Date(y, m, 1));
  const end = iso(new Date(y, m + 1, 0));
  const [t, h] = await Promise.all([api.team(start, end), api.holidays()]);
  hidden.value = t.hidden;
  members.value = t.members;
  leaves.value = t.leaves;
  holidays.value = new Set(h.holidays.map((x) => x.date));
}
function shift(n: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1);
  load();
}
onActivated(load);
</script>

<template>
  <div class="space-y-8">
    <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <p class="eyebrow mb-1">Team</p>
        <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">{{ monthLabel }}</h1>
        <p class="text-slate-500 dark:text-slate-400 mt-1">Who is away across the team this month.</p>
      </div>
      <div class="flex items-center gap-2">
        <select v-if="departmentOptions.length > 1" v-model="selectedDept" aria-label="Filter by team" class="input !py-2 !px-3 !w-44 !text-sm font-semibold mr-1">
          <option value="all">All teams</option>
          <option v-for="o in departmentOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
        <button type="button" aria-label="Previous month" class="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40" @click="shift(-1)">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <button type="button" aria-label="Next month" class="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40" @click="shift(1)">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>
    </header>

    <div v-if="hidden" class="card flex flex-col items-center justify-center py-16 text-center">
      <div class="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 mb-4">
        <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
      </div>
      <p class="text-base font-semibold text-slate-700 dark:text-slate-200">Team view hidden</p>
      <p class="text-slate-500 dark:text-slate-400 mt-1 max-w-sm">The team view has been hidden by your administrator.</p>
    </div>

    <div v-else class="card !p-0 overflow-hidden">
      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-100 dark:border-slate-800 px-4 sm:px-6 py-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
        <span class="inline-flex items-center gap-1.5"><span class="h-3 w-3 rounded-sm bg-accent-500/80"></span>On leave</span>
        <span class="inline-flex items-center gap-1.5"><span class="h-3 w-3 rounded-sm ring-1 ring-brand-400 dark:ring-brand-700 bg-slate-50 dark:bg-slate-900/50"></span>Public holiday</span>
        <span class="inline-flex items-center gap-1.5"><span class="h-3 w-3 rounded-sm bg-slate-100 dark:bg-slate-800/50"></span>Weekend</span>
        <span class="inline-flex items-center gap-1.5"><span class="h-3 w-3 rounded-sm border border-brand-500 ring-1 ring-inset ring-brand-500/20"></span>Today</span>
      </div>
      <div class="overflow-x-auto">
        <div class="min-w-max p-4 sm:p-6">
          <div class="grid gap-1 sm:gap-1.5" :style="{ gridTemplateColumns: `180px repeat(${days.length}, 30px)` }">
            <div class="text-[0.65rem] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2 flex items-center">Member</div>
            <div v-for="d in days" :key="'h' + d.getDate()" class="text-center text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 mb-2 py-0.5" :class="{ '!text-brand-600 dark:!text-brand-400 ring-1 ring-brand-500 rounded-md': iso(d) === todayIso, '!text-slate-300 dark:!text-slate-600': isWeekend(d) }">
              {{ d.getDate() }}
            </div>

            <template v-for="row in grid" :key="row.member.id">
              <div class="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center pr-4 truncate">{{ row.member.name }}</div>
              <div
                v-for="cell in row.cells"
                :key="row.member.id + '-' + cell.iso"
                class="h-8 rounded-lg border transition-all hover:scale-[1.08] hover:shadow-soft relative overflow-hidden"
                :class="[
                  cell.today ? 'border-brand-500 ring-1 ring-inset ring-brand-500/20' : 'border-slate-50 dark:border-slate-800',
                  cell.hasLeave ? 'shadow-soft' : (cell.weekend ? 'bg-slate-100 dark:bg-slate-800/50' : 'bg-slate-50 dark:bg-slate-900/50'),
                  { 'ring-1 ring-brand-400 dark:ring-brand-700': cell.holiday && !cell.hasLeave }
                ]"
                :title="cell.title"
              >
                <span v-if="cell.slots.full" class="absolute inset-0" :style="{ background: cell.slots.full.color }"></span>
                <template v-else>
                  <span v-if="cell.slots.am" class="absolute inset-y-0 left-0 w-1/2" :style="{ background: cell.slots.am.color }"></span>
                  <span v-if="cell.slots.pm" class="absolute inset-y-0 right-0 w-1/2" :style="{ background: cell.slots.pm.color }"></span>
                </template>
              </div>
            </template>
          </div>
        </div>
      </div>
      <div v-if="!visibleMembers.length" class="flex flex-col items-center justify-center py-14 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/10 text-brand-500 dark:text-brand-400 mb-3">
          <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <p class="text-slate-500 dark:text-slate-400">No team members to show.</p>
      </div>
    </div>
  </div>
</template>
