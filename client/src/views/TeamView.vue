<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';

import { api } from '../api';

const cursor = ref(new Date());
const hidden = ref(false);
const members = ref<any[]>([]);
const leaves = ref<any[]>([]);
const holidays = ref<Set<string>>(new Set());

const monthLabel = computed(() =>
  cursor.value.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
);

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const days = computed(() => {
  const y = cursor.value.getFullYear();
  const m = cursor.value.getMonth();
  const n = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => new Date(y, m, i + 1));
});

function leaveOn(userId: number, d: Date) {
  const key = iso(d);
  return leaves.value.find((l) => l.user_id === userId && key >= l.date_start && key <= l.date_end);
}
function isWeekend(d: Date) {
  return d.getDay() === 0 || d.getDay() === 6;
}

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
  <div class="rise">
    <header class="head">
      <div>
        <p class="kicker">Team</p>
        <h1>{{ monthLabel }}</h1>
      </div>
      <div class="controls">
        <button class="btn btn--ghost sm" @click="shift(-1)">‹</button>
        <button class="btn btn--ghost sm" @click="shift(1)">›</button>
      </div>
    </header>

    <div v-if="hidden" class="card empty">The team view has been hidden by your administrator.</div>

    <div v-else class="card chart">
      <div class="grid" :style="{ gridTemplateColumns: `160px repeat(${days.length}, 1fr)` }">
        <div class="corner">Member</div>
        <div v-for="d in days" :key="'h' + d.getDate()" class="dh" :class="{ we: isWeekend(d), hol: holidays.has(iso(d)) }">
          {{ d.getDate() }}
        </div>

        <template v-for="m in members" :key="m.id">
          <div class="who">{{ m.name }}</div>
          <div
            v-for="d in days"
            :key="m.id + '-' + d.getDate()"
            class="cell"
            :class="{ we: isWeekend(d), hol: holidays.has(iso(d)) }"
            :style="leaveOn(m.id, d) ? { background: leaveOn(m.id, d).color } : {}"
            :title="leaveOn(m.id, d) ? leaveOn(m.id, d).type_name : ''"
          ></div>
        </template>
      </div>
      <p v-if="!members.length" class="muted" style="padding:1rem">No team members to show.</p>
    </div>
  </div>
</template>

<style scoped>
.kicker { text-transform: uppercase; letter-spacing: .2em; font-size: .72rem; font-weight: 700; color: var(--accent-ink); margin: 0 0 .4rem; }
.head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 1.5rem; }
.head h1 { font-size: clamp(2rem, 4vw, 2.6rem); }
.controls { display: flex; gap: .5rem; }
.chart { padding: 1rem; overflow-x: auto; }
.empty { padding: 2rem; text-align: center; }
.grid { display: grid; gap: 2px; min-width: 700px; }
.corner { font-size: .72rem; font-weight: 700; text-transform: uppercase; color: var(--ink-mute); }
.dh { text-align: center; font-size: .68rem; font-weight: 700; color: var(--ink-mute); }
.dh.we { color: var(--ink-mute); opacity: .6; }
.dh.hol { color: var(--accent-ink); }
.who { font-size: .85rem; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-right: .5rem; display: flex; align-items: center; }
.cell { height: 26px; border-radius: 4px; background: var(--surface-2); border: 1px solid var(--border); }
.cell.we { background: color-mix(in oklab, var(--ink) 6%, var(--surface-2)); }
.cell.hol { outline: 1px solid color-mix(in oklab, var(--accent) 40%, transparent); }
</style>
