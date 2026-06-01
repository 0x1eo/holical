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

// follow the selection if it lands outside the current month
watch(start, (s) => {
  if (s) cursor.value = parse(s);
});

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
);

const holiMap = computed(() => new Map(props.holidays.map((h) => [h.date, h.name])));
const bookedSet = computed(() => {
  const set = new Set<string>();
  for (const l of props.leaves) {
    if (['canceled', 'rejected'].includes(l.status)) continue;
    const a = parse(l.date_start);
    const b = parse(l.date_end);
    for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) set.add(iso(d));
  }
  return set;
});

interface Cell {
  iso: string;
  day: number;
  inMonth: boolean;
  weekend: boolean;
  holiday?: string;
  booked: boolean;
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
      booked: bookedSet.value.has(key),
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

function pick(c: Cell) {
  if (c.past) return;
  if (props.single) {
    start.value = c.iso;
    end.value = c.iso;
    return;
  }
  // range selection
  if (!start.value || (start.value && end.value)) {
    // begin a fresh range
    start.value = c.iso;
    end.value = '';
  } else if (c.iso < start.value) {
    // clicked before the current start, so move the start back
    start.value = c.iso;
  } else {
    end.value = c.iso;
  }
}

function clear() {
  start.value = '';
  end.value = '';
}

function state(c: Cell) {
  const s = start.value;
  const e = end.value || (props.single ? start.value : '');
  if (s && c.iso === s) return 'sel sel-start';
  if (e && c.iso === e) return 'sel sel-end';
  if (s && e && c.iso > s && c.iso < e) return 'in-range';
  return '';
}

const dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function fmt(s: string) {
  return parse(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
const summary = computed(() => {
  if (!start.value) return props.single ? 'Pick a date' : 'Pick your dates';
  if (props.single) return fmt(start.value);
  if (!end.value) return `${fmt(start.value)} → …`;
  return `${fmt(start.value)} → ${fmt(end.value)}`;
});
</script>

<template>
  <div class="dp">
    <div class="dp-head">
      <button type="button" class="nav" @click="shift(-1)" aria-label="Previous month">‹</button>
      <strong>{{ monthLabel }}</strong>
      <button type="button" class="nav" @click="shift(1)" aria-label="Next month">›</button>
    </div>

    <div class="dp-dow">
      <span v-for="d in dows" :key="d">{{ d }}</span>
    </div>

    <div class="dp-weeks">
      <div v-for="(w, wi) in weeks" :key="wi" class="dp-week">
        <button
          v-for="c in w"
          :key="c.iso"
          type="button"
          class="dp-cell"
          :class="[
            state(c),
            {
              out: !c.inMonth,
              weekend: c.weekend,
              holiday: !!c.holiday,
              booked: c.booked,
              today: c.iso === todayIso,
              past: c.past,
            },
          ]"
          :disabled="c.past"
          :title="c.holiday || (c.booked ? 'You already have leave on this day' : '')"
          @click="pick(c)"
        >
          {{ c.day }}
        </button>
      </div>
    </div>

    <div class="dp-foot">
      <span class="sum">{{ summary }}</span>
      <button v-if="start" type="button" class="clear" @click="clear">Clear</button>
    </div>
  </div>
</template>

<style scoped>
.dp {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface-2);
  padding: 0.75rem;
}
.dp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.6rem;
}
.dp-head strong {
  font-family: var(--font-display);
  font-size: 1.05rem;
}
.nav {
  width: 2rem;
  height: 2rem;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--ink);
  cursor: pointer;
  font-size: 1.1rem;
  line-height: 1;
  transition: background-color 0.18s var(--ease), border-color 0.18s var(--ease);
}
.nav:hover {
  border-color: var(--accent);
}
.dp-dow {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  margin-bottom: 4px;
}
.dp-dow span {
  text-align: center;
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-mute);
}
.dp-weeks {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dp-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}
.dp-cell {
  height: 2.4rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink);
  font-weight: 600;
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background-color 0.14s var(--ease), color 0.14s var(--ease);
}
.dp-cell:hover:not(:disabled) {
  background: color-mix(in oklab, var(--accent) 16%, transparent);
}
.dp-cell.past {
  color: var(--ink-mute);
  opacity: 0.35;
  cursor: not-allowed;
}
.dp-cell.out {
  color: var(--ink-mute);
  opacity: 0.5;
}
.dp-cell.weekend {
  color: var(--ink-mute);
}
.dp-cell.today {
  box-shadow: inset 0 0 0 1px var(--accent);
}
.dp-cell.holiday {
  background: color-mix(in oklab, var(--accent) 10%, transparent);
}
.dp-cell.booked {
  text-decoration: line-through;
  color: var(--ink-mute);
}
.dp-cell.in-range {
  background: color-mix(in oklab, var(--accent) 18%, transparent);
  border-radius: 0;
}
.dp-cell.sel {
  background: var(--accent);
  color: #fff8ef;
}
.dp-cell.sel-start {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
.dp-cell.sel-end {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
.dp-cell.sel.sel-start.sel-end {
  border-radius: var(--radius-sm);
}
.dp-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.6rem;
  padding-top: 0.6rem;
  border-top: 1px dashed var(--border);
}
.sum {
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--ink-soft);
}
.clear {
  border: none;
  background: transparent;
  color: var(--accent-ink);
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}
.clear:hover {
  text-decoration: underline;
}
</style>
