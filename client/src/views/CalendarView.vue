<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';
import { api, type Holiday, type Leave } from '../api';

const cursor = ref(new Date());
const leaves = ref<Leave[]>([]);
const holidays = ref<Holiday[]>([]);

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
);

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface Cell {
  date: Date;
  iso: string;
  inMonth: boolean;
  weekend: boolean;
  holiday?: string;
  leaves: Leave[];
}

const weeks = computed<Cell[][]>(() => {
  const y = cursor.value.getFullYear();
  const m = cursor.value.getMonth();
  const first = new Date(y, m, 1);
  // Monday-first grid
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - startOffset);
  const holiMap = new Map(holidays.value.map((h) => [h.date, h.name]));

  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = iso(d);
    cells.push({
      date: d,
      iso: key,
      inMonth: d.getMonth() === m,
      weekend: d.getDay() === 0 || d.getDay() === 6,
      holiday: holiMap.get(key),
      leaves: leaves.value.filter((l) => key >= l.date_start && key <= l.date_end),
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
  const [lv, h] = await Promise.all([api.leaves(), api.holidays()]);
  leaves.value = lv.leaves;
  holidays.value = h.holidays;
}
onActivated(load);

const dows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const todayIso = iso(new Date());
</script>

<template>
  <div class="cal rise">
    <header class="cal-head">
      <div>
        <p class="kicker">Calendar</p>
        <h1>{{ monthLabel }}</h1>
      </div>
      <div class="controls">
        <button class="btn btn--ghost sm" @click="shift(-1)">‹</button>
        <button class="btn btn--ghost sm" @click="today">Today</button>
        <button class="btn btn--ghost sm" @click="shift(1)">›</button>
      </div>
    </header>

    <div class="card grid-card">
      <div class="dow">
        <span v-for="d in dows" :key="d">{{ d }}</span>
      </div>
      <div class="weeks">
        <div v-for="(w, wi) in weeks" :key="wi" class="week">
          <div
            v-for="c in w"
            :key="c.iso"
            class="cell"
            :class="{
              out: !c.inMonth,
              weekend: c.weekend,
              holiday: !!c.holiday,
              today: c.iso === todayIso,
            }"
          >
            <span class="num">{{ c.date.getDate() }}</span>
            <span v-if="c.holiday" class="holi" :title="c.holiday">{{ c.holiday }}</span>
            <div class="pills">
              <span
                v-for="l in c.leaves"
                :key="l.id"
                class="pill"
                :style="{ background: l.color }"
                :title="l.type_name"
              ></span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="legend">
      <span class="lg"><i class="sw weekend"></i> Weekend</span>
      <span class="lg"><i class="sw holiday"></i> Public holiday</span>
      <span class="lg"><i class="sw" style="background: var(--accent)"></i> Your leave</span>
    </div>
  </div>
</template>

<style scoped>
.kicker {
  text-transform: uppercase;
  letter-spacing: 0.2em;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--accent-ink);
  margin: 0 0 0.4rem;
}
.cal-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}
.cal-head h1 {
  font-size: clamp(2rem, 4vw, 2.6rem);
}
.controls {
  display: flex;
  gap: 0.5rem;
}
.grid-card {
  padding: 1rem;
  overflow: hidden;
}
.dow {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  padding: 0 0 0.6rem;
}
.dow span {
  text-align: center;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-mute);
}
.weeks {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}
.cell {
  position: relative;
  min-height: 84px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--surface);
  padding: 0.4rem 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.cell.out {
  opacity: 0.4;
}
.cell.weekend {
  background: var(--surface-2);
}
.cell.holiday {
  background: color-mix(in oklab, var(--accent) 12%, var(--surface));
  border-color: color-mix(in oklab, var(--accent) 40%, var(--border));
}
.cell.today {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1px var(--accent);
}
.num {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  font-size: 0.9rem;
}
.holi {
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--accent-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pills {
  margin-top: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.pill {
  height: 6px;
  flex: 1 1 auto;
  min-width: 14px;
  border-radius: 999px;
}
.legend {
  display: flex;
  gap: 1.5rem;
  margin-top: 1rem;
  font-size: 0.85rem;
  color: var(--ink-soft);
}
.lg {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}
.sw {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 4px;
  display: inline-block;
  border: 1px solid var(--border);
}
.sw.weekend {
  background: var(--surface-2);
}
.sw.holiday {
  background: color-mix(in oklab, var(--accent) 35%, var(--surface));
}

@media (max-width: 640px) {
  .cell {
    min-height: 60px;
  }
  .holi {
    display: none;
  }
}
</style>
