<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';
import { api, type Holiday, type Leave, type LeaveType } from '../api';
import { splitDayLeaves, type DaySlots } from '../lib/dayparts';

const cursor = ref(new Date());
const leaves = ref<Leave[]>([]);
const holidays = ref<Holiday[]>([]);
const leaveTypes = ref<LeaveType[]>([]);
const loaded = ref(false);

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
);

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const leavesByDay = computed(() => {
  const map = new Map<string, Leave[]>();
  for (const l of leaves.value) {
    if (l.status === 'canceled' || l.status === 'rejected') continue;
    const a = new Date(l.date_start + 'T00:00:00');
    const b = new Date(l.date_end + 'T00:00:00');
    for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
      const k = iso(d);
      const arr = map.get(k);
      if (arr) arr.push(l);
      else map.set(k, [l]);
    }
  }
  return map;
});

interface Cell {
  date: Date;
  iso: string;
  inMonth: boolean;
  weekend: boolean;
  holiday?: string;
  leaves: Leave[];
  slots: DaySlots<Leave>;
}

const weeks = computed<Cell[][]>(() => {
  const y = cursor.value.getFullYear();
  const m = cursor.value.getMonth();
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - startOffset);
  const holiMap = new Map(holidays.value.map((h) => [h.date, h.name]));

  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = iso(d);
    const dayLeaves = leavesByDay.value.get(key) ?? [];
    cells.push({
      date: d,
      iso: key,
      inMonth: d.getMonth() === m,
      weekend: d.getDay() === 0 || d.getDay() === 6,
      holiday: holiMap.get(key),
      leaves: dayLeaves,
      slots: splitDayLeaves(dayLeaves, key),
    });
  }
  const rows: Cell[][] = [];
  for (let i = 0; i < 42; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
});

function shift(n: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1);
}
function today() {
  cursor.value = new Date();
}

async function load() {
  const [lv, h, lt] = await Promise.all([api.leaves(), api.holidays(), api.leaveTypes()]);
  leaves.value = lv.leaves;
  holidays.value = h.holidays;
  leaveTypes.value = lt.leaveTypes;
  loaded.value = true;
}
onActivated(load);

const dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const todayIso = iso(new Date());

function readableOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 'white';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6 ? '#0f172a' : 'white';
}
</script>

<template>
  <div class="space-y-8">
    <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <p class="eyebrow mb-1">Calendar</p>
        <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">{{ monthLabel }}</h1>
        <p class="text-slate-500 dark:text-slate-400 mt-1">Leave and public holidays at a glance.</p>
      </div>
      <div class="flex items-center gap-2">
        <button class="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40" @click="shift(-1)" aria-label="Previous month">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <button class="btn btn-ghost !py-2 !text-xs !font-bold uppercase tracking-widest" @click="today">Today</button>
        <button class="w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-brand-600 dark:hover:text-brand-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40" @click="shift(1)" aria-label="Next month">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>
    </header>

    <div class="card !p-2 sm:!p-4 shadow-soft">
      <div class="grid grid-cols-7 gap-1 sm:gap-2 mb-2 sm:mb-4">
        <span v-for="d in dows" :key="d" class="text-center text-[0.65rem] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {{ d }}
        </span>
      </div>
      
      <div v-if="!loaded" class="space-y-1 sm:space-y-2">
        <div v-for="r in 6" :key="r" class="grid grid-cols-7 gap-1 sm:gap-2">
          <div v-for="c in 7" :key="c" class="h-20 sm:h-32 bg-slate-50 dark:bg-slate-900/50 rounded-xl animate-pulse border border-slate-100 dark:border-slate-800/50"></div>
        </div>
      </div>
      
      <div v-else class="space-y-1 sm:space-y-2">
        <div v-for="(w, wi) in weeks" :key="wi" class="grid grid-cols-7 gap-1 sm:gap-2">
          <div
            v-for="c in w"
            :key="c.iso"
            class="h-20 sm:h-32 bg-white dark:bg-slate-900 border rounded-xl p-1.5 sm:p-2.5 flex flex-col gap-1 transition-all hover:shadow-soft hover:border-slate-200 dark:hover:border-slate-700"
            :class="[
              c.iso === todayIso ? 'border-brand-500 ring-1 ring-inset ring-brand-500 shadow-soft' : 'border-slate-100 dark:border-slate-800',
              {
                'opacity-40': !c.inMonth,
                'bg-slate-50/50 dark:bg-slate-800/20': c.weekend,
                'bg-brand-50/30 dark:bg-brand-900/10 !border-brand-200/50 dark:!border-brand-800/50': c.holiday
              }
            ]"
          >
            <span
              class="text-xs sm:text-sm font-bold"
              :class="c.iso === todayIso
                ? 'inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 -ml-0.5 rounded-full bg-brand-600 text-white'
                : 'text-slate-900 dark:text-white'"
            >
              {{ c.date.getDate() }}
            </span>
            <span v-if="c.holiday" class="inline-flex items-center gap-1 text-[0.6rem] sm:text-[0.65rem] font-bold text-brand-700 dark:text-brand-400 leading-tight truncate" :title="c.holiday">
              <svg class="hidden sm:block w-2.5 h-2.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="10"/></svg>
              <span class="truncate">{{ c.holiday }}</span>
            </span>
            <div class="mt-auto overflow-hidden">
              <span
                v-if="c.slots.full"
                class="block h-3 sm:h-4 text-[0.5rem] sm:text-[0.6rem] font-bold px-1 sm:px-1.5 rounded uppercase tracking-tighter truncate leading-3 sm:leading-4"
                :style="{ background: c.slots.full.color, color: readableOn(c.slots.full.color) }"
                :title="c.slots.full.type_name"
              >{{ c.slots.full.type_name }}</span>
              <div v-else-if="c.slots.am || c.slots.pm" class="flex gap-0.5 h-3 sm:h-4">
                <span
                  class="w-1/2 text-[0.5rem] sm:text-[0.6rem] font-bold px-0.5 sm:px-1 rounded-l rounded-r-sm uppercase tracking-tighter truncate leading-3 sm:leading-4"
                  :style="c.slots.am ? { background: c.slots.am.color, color: readableOn(c.slots.am.color) } : {}"
                  :class="{ 'bg-slate-100/60 dark:bg-slate-800/40': !c.slots.am }"
                  :title="c.slots.am ? `Morning: ${c.slots.am.type_name}` : ''"
                >{{ c.slots.am?.type_name }}</span>
                <span
                  class="w-1/2 text-[0.5rem] sm:text-[0.6rem] font-bold px-0.5 sm:px-1 rounded-r rounded-l-sm uppercase tracking-tighter truncate leading-3 sm:leading-4 text-right"
                  :style="c.slots.pm ? { background: c.slots.pm.color, color: readableOn(c.slots.pm.color) } : {}"
                  :class="{ 'bg-slate-100/60 dark:bg-slate-800/40': !c.slots.pm }"
                  :title="c.slots.pm ? `Afternoon: ${c.slots.pm.type_name}` : ''"
                >{{ c.slots.pm?.type_name }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card !p-4 shadow-soft">
      <p class="text-[0.65rem] font-bold uppercase tracking-widest text-accent-600 dark:text-accent-400 mb-3">Legend</p>
      <div class="flex flex-wrap gap-x-6 gap-y-3">
        <div class="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
          <div class="w-3 h-3 bg-slate-50 dark:bg-slate-800/20 border border-slate-200 dark:border-slate-700 rounded-sm"></div>
          <span>Weekend</span>
        </div>
        <div class="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
          <div class="w-3 h-3 bg-brand-50 dark:bg-brand-900/10 border border-brand-200 dark:border-brand-800 rounded-sm"></div>
          <span>Public holiday</span>
        </div>
        <div v-for="t in leaveTypes" :key="t.id" class="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
          <div class="w-3 h-3 rounded-sm" :style="{ background: t.color }"></div>
          <span>{{ t.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
