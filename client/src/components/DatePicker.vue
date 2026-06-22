<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Holiday, Leave } from '../api';

const props = withDefaults(
  defineProps<{
    single?: boolean;
    holidays?: Holiday[];
    leaves?: Leave[];
  }>(),
  { single: false, holidays: () => [], leaves: () => [] },
);

const start = defineModel<string>('start', { default: '' });
const end = defineModel<string>('end', { default: '' });

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parse(s: string) {
  return new Date(s + 'T00:00:00');
}

const todayIso = iso(new Date());
const cursor = ref(start.value ? parse(start.value) : new Date());

watch(start, (s) => {
  if (s) cursor.value = parse(s);
});

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
);

const DAY_MORNING = 2;
const DAY_AFTERNOON = 3;

const holiMap = computed(() => new Map(props.holidays.map((h) => [h.date, h.name])));

// Per-day occupancy by half. A day with only one half taken stays selectable
// so the complementary half can still be booked (e.g. morning annual leave +
// afternoon free half-day); only a fully-occupied day blocks selection.
const occupancy = computed(() => {
  const map = new Map<string, { am: boolean; pm: boolean }>();
  const mark = (key: string, am: boolean, pm: boolean) => {
    const cur = map.get(key) ?? { am: false, pm: false };
    map.set(key, { am: cur.am || am, pm: cur.pm || pm });
  };
  for (const l of props.leaves) {
    if (['canceled', 'rejected'].includes(l.status)) continue;
    const a = parse(l.date_start);
    const b = parse(l.date_end);
    for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
      const key = iso(d);
      const isStart = key === l.date_start;
      const isEnd = key === l.date_end;
      let am = true;
      let pm = true;
      if (isStart && isEnd) {
        if (l.day_part_start === DAY_MORNING) pm = false;
        else if (l.day_part_start === DAY_AFTERNOON) am = false;
      } else if (isStart) {
        if (l.day_part_start === DAY_AFTERNOON) am = false;
      } else if (isEnd) {
        if (l.day_part_end === DAY_MORNING) pm = false;
      }
      mark(key, am, pm);
    }
  }
  return map;
});

const blockedSet = computed(() => {
  const set = new Set<string>();
  for (const [k, o] of occupancy.value) if (o.am && o.pm) set.add(k);
  return set;
});

interface Cell {
  iso: string;
  day: number;
  inMonth: boolean;
  weekend: boolean;
  holiday?: string;
  booked: boolean;
  partial: boolean;
  past: boolean;
}

const weeks = computed<Cell[][]>(() => {
  const y = cursor.value.getFullYear();
  const m = cursor.value.getMonth();
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday-first
  const gridStart = new Date(y, m, 1 - startOffset);

  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const key = iso(d);
    cells.push({
      iso: key,
      day: d.getDate(),
      inMonth: d.getMonth() === m,
      weekend: d.getDay() === 0 || d.getDay() === 6,
      holiday: holiMap.value.get(key),
      booked: blockedSet.value.has(key),
      partial: !blockedSet.value.has(key) && occupancy.value.has(key),
      past: key < todayIso,
    });
  }
  const rows: Cell[][] = [];
  for (let i = 0; i < 42; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
});

function shift(n: number) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1);
}

function selectable(c: Cell): boolean {
  return !c.past && !c.weekend && !c.holiday && !c.booked;
}

function reason(c: Cell): string {
  if (c.booked) return 'You already have leave on this day';
  if (c.holiday) return `${c.holiday} (public holiday)`;
  if (c.weekend) return "Weekends can't be selected";
  if (c.past) return 'This date has already passed';
  if (c.partial) return 'Half of this day is booked — the other half is still free';
  return '';
}

function pick(c: Cell) {
  if (!selectable(c)) return;
  if (props.single) {
    start.value = c.iso;
    end.value = c.iso;
    return;
  }
  // A single click selects that day on its own (start === end), so the request
  // is immediately usable. A second click on a different day extends to a range.
  const hasRange = !!start.value && !!end.value && start.value !== end.value;
  if (!start.value || hasRange) {
    start.value = c.iso;
    end.value = c.iso;
    return;
  }
  if (c.iso === start.value) return;
  const [lo, hi] = c.iso < start.value ? [c.iso, start.value] : [start.value, c.iso];
  for (const d of blockedSet.value) {
    if (d > lo && d < hi) return;
  }
  start.value = lo;
  end.value = hi;
}

function clear() {
  start.value = '';
  end.value = '';
}

function state(c: Cell) {
  const s = start.value;
  const e = end.value || (props.single ? start.value : '');
  if (s && c.iso === s) {
    return e && e !== s ? 'rounded-l-xl bg-brand-600 text-white' : 'rounded-xl bg-brand-600 text-white';
  }
  if (e && c.iso === e) return e === s ? 'rounded-xl bg-brand-600 text-white' : 'rounded-r-xl bg-brand-600 text-white';
  if (s && e && c.iso > s && c.iso < e) return 'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300';
  return '';
}

const todayLabel = (c: Cell) => (c.iso === todayIso ? ', today' : '');
function ariaLabel(c: Cell): string {
  const full = parse(c.iso).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const r = reason(c);
  return `${full}${todayLabel(c)}${r ? `, ${r}` : ''}`;
}

const dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function fmt(s: string) {
  return parse(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
const summary = computed(() => {
  if (!start.value) return props.single ? 'Pick a date' : 'Pick your dates';
  if (props.single || start.value === end.value) return fmt(start.value);
  if (!end.value) return `From ${fmt(start.value)}`;
  return `${fmt(start.value)} to ${fmt(end.value)}`;
});
</script>

<template>
  <div class="card !p-4 max-w-sm">
    <div class="flex items-center justify-between mb-4">
      <button type="button" class="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-brand-600 dark:hover:bg-slate-800 dark:hover:text-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 transition-all" @click="shift(-1)" aria-label="Previous month">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <span class="font-bold text-slate-900 dark:text-white tracking-tight">{{ monthLabel }}</span>
      <button type="button" class="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 hover:text-brand-600 dark:hover:bg-slate-800 dark:hover:text-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 transition-all" @click="shift(1)" aria-label="Next month">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
      </button>
    </div>

    <div class="grid grid-cols-7 gap-1 mb-1">
      <span v-for="d in dows" :key="d" class="text-center text-[0.65rem] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {{ d }}
      </span>
    </div>

    <div class="grid grid-cols-7 gap-y-1" role="group" :aria-label="monthLabel">
      <template v-for="(w, wi) in weeks" :key="wi">
        <button
          v-for="c in w"
          :key="c.iso"
          type="button"
          class="h-10 w-full flex items-center justify-center text-sm font-semibold transition-all relative focus-visible:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/40 focus-visible:rounded-lg"
          :class="[
            state(c),
            {
              'text-slate-300 dark:text-slate-700': !c.inMonth && !state(c),
              'text-slate-400 dark:text-slate-600': c.weekend && !state(c),
              'bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-accent-300 rounded-lg': c.holiday && !state(c),
              'line-through text-slate-300 dark:text-slate-700': c.booked && !state(c),
              'ring-1 ring-inset ring-brand-500 rounded-lg': c.iso === todayIso && !state(c),
              'opacity-30': c.past && !state(c),
              'cursor-not-allowed': !selectable(c),
              'hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-500/15 dark:hover:text-brand-300 rounded-lg': selectable(c) && !state(c)
            },
          ]"
          :disabled="!selectable(c)"
          :aria-pressed="state(c).includes('bg-brand-600')"
          :aria-label="ariaLabel(c)"
          :title="reason(c)"
          @click="pick(c)"
        >
          {{ c.day }}
          <span
            v-if="c.partial && !state(c)"
            class="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-400 dark:bg-amber-500"
            aria-hidden="true"
          ></span>
        </button>
      </template>
    </div>

    <p class="mt-4 flex items-center justify-center flex-wrap gap-x-4 gap-y-1.5 text-[0.7rem] text-slate-400 dark:text-slate-400 text-center">
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block w-2 h-2 rounded-full bg-accent-300 dark:bg-accent-500/50"></span>
        Weekends and public holidays can't be booked.
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block w-1 h-1 rounded-full bg-amber-400 dark:bg-amber-500"></span>
        Half-day already booked
      </span>
    </p>

    <div class="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
      <span class="text-xs font-bold text-slate-600 dark:text-slate-300 tracking-tight uppercase">{{ summary }}</span>
      <button v-if="start" type="button" class="text-xs font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 rounded-md px-1 transition-colors uppercase" @click="clear">Clear</button>
    </div>
  </div>
</template>
