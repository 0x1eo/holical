<script setup lang="ts">
import { computed, onActivated, reactive, ref, watch } from 'vue';
import {
  api,
  type Balance,
  type Holiday,
  type Leave,
  type LeaveType,
} from '../api';
import { auth } from '../stores/auth';
import DatePicker from '../components/DatePicker.vue';

const year = new Date().getFullYear();

const balance = ref<Balance | null>(null);
const leaveTypes = ref<LeaveType[]>([]);
const leaves = ref<Leave[]>([]);
const holidays = ref<Holiday[]>([]);
const loading = ref(true);

const form = reactive({
  leaveTypeId: 0,
  start: '',
  end: '',
  dayPartStart: 1,
  dayPartEnd: 1,
  note: '',
});
const formError = ref('');
const formOk = ref('');
const submitting = ref(false);

const selectedType = computed(() =>
  leaveTypes.value.find((t) => t.id === form.leaveTypeId),
);
const isSingle = computed(
  () => !!selectedType.value && (selectedType.value.single_day || selectedType.value.half_day),
);

// Switching leave type clears the selected dates — a range picked for annual
// leave shouldn't carry over to a single-day type like Birthday or a half-day.
watch(
  () => form.leaveTypeId,
  () => {
    form.start = '';
    form.end = '';
    form.dayPartStart = 1;
    form.dayPartEnd = 1;
  },
);

const pct = computed(() =>
  balance.value
    ? Math.min(100, Math.round((balance.value.used / balance.value.allowance) * 100))
    : 0,
);

async function loadAll() {
  loading.value = true;
  const [b, lt, lv, h] = await Promise.all([
    api.balance(year),
    api.leaveTypes(),
    api.leaves(),
    api.holidays(),
  ]);
  balance.value = b.balance;
  leaveTypes.value = lt.leaveTypes;
  leaves.value = lv.leaves;
  holidays.value = h.holidays;
  if (!form.leaveTypeId && leaveTypes.value.length) {
    form.leaveTypeId = leaveTypes.value[0].id;
  }
  loading.value = false;
}

function fmt(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const STATUS_LABEL: Record<string, string> = {
  new: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  pended_revoke: 'Revoke pending',
  canceled: 'Cancelled',
};

async function onBook() {
  formError.value = '';
  formOk.value = '';
  if (!form.start || (!isSingle.value && !form.end)) {
    formError.value = 'Please choose your dates.';
    return;
  }
  submitting.value = true;
  try {
    const end = isSingle.value ? form.start : form.end;
    const res = await api.book({
      leaveTypeId: form.leaveTypeId,
      start: form.start,
      end,
      dayPartStart: form.dayPartStart,
      dayPartEnd: isSingle.value ? form.dayPartStart : form.dayPartEnd,
      note: form.note || undefined,
    });
    balance.value = res.balance;
    const pending = res.leave.status === 'new';
    formOk.value = pending
      ? `Requested ${res.leave.type_name} — ${Number(res.leave.working_days)} day(s), awaiting approval.`
      : `Booked ${res.leave.type_name} — ${Number(res.leave.working_days)} day(s).`;
    form.start = '';
    form.end = '';
    form.dayPartStart = 1;
    form.dayPartEnd = 1;
    form.note = '';
    await loadAll();
  } catch (e: any) {
    formError.value = e?.message ?? 'Could not book leave.';
  } finally {
    submitting.value = false;
  }
}

async function onDelete(id: number) {
  await api.deleteLeave(id);
  await loadAll();
}

onActivated(loadAll);
</script>

<template>
  <div class="dash">
    <header class="head rise">
      <div>
        <p class="kicker">{{ year }} · your year</p>
        <h1>Hello, {{ auth.user?.name.split(' ')[0] }}.</h1>
      </div>
    </header>

    <section class="grid">
      <div class="col">
        <!-- Balance -->
        <article class="card balance rise" style="animation-delay: 0.05s">
          <div class="ring" :style="{ '--p': pct }">
            <div class="ring-inner">
              <strong>{{ balance?.remaining ?? '–' }}</strong>
              <span>days left</span>
            </div>
          </div>
          <div class="bal-meta">
            <h3>Annual allowance</h3>
            <ul>
              <li><span>Allowance</span><b>{{ balance?.allowance ?? '–' }}</b></li>
              <li><span>Used</span><b>{{ balance?.used ?? '–' }}</b></li>
              <li><span>Remaining</span><b class="accent">{{ balance?.remaining ?? '–' }}</b></li>
            </ul>
          </div>
        </article>

        <!-- Bookings -->
        <section class="card list rise" style="animation-delay: 0.15s">
          <header class="list-head">
            <h3>Your bookings</h3>
            <span class="muted">{{ leaves.length }} total</span>
          </header>

          <p v-if="!loading && !leaves.length" class="empty muted">
            Nothing booked yet — your time off will appear here.
          </p>

          <ul v-else class="rows">
            <li v-for="l in leaves" :key="l.id" class="row">
              <span class="bar" :style="{ background: l.color }"></span>
              <div class="row-main">
                <strong>{{ l.type_name }}</strong>
                <span class="muted">
                  {{ fmt(l.date_start) }}
                  <template v-if="l.date_end !== l.date_start"> → {{ fmt(l.date_end) }}</template>
                </span>
                <span v-if="l.note" class="row-note muted">“{{ l.note }}”</span>
              </div>
              <span class="badge" :class="l.status">{{ STATUS_LABEL[l.status] ?? l.status }}</span>
              <span class="cost tag">{{ Number(l.working_days) }} d</span>
              <button class="del" title="Cancel" @click="onDelete(l.id)" aria-label="Cancel booking">×</button>
            </li>
          </ul>
        </section>
      </div>

      <!-- Booking -->
      <article class="card book rise" style="animation-delay: 0.1s">
        <h3>Book time off</h3>
        <form @submit.prevent="onBook">
          <div class="field">
            <label>Type</label>
            <div class="types">
              <button
                v-for="t in leaveTypes"
                :key="t.id"
                type="button"
                class="type"
                :class="{ active: t.id === form.leaveTypeId }"
                @click="form.leaveTypeId = t.id"
              >
                <span class="dot" :style="{ background: t.color }"></span>
                {{ t.name }}
                <em v-if="t.half_day">½ day</em>
                <em v-else-if="t.single_day">1 day</em>
              </button>
            </div>
          </div>

          <div class="field">
            <label>{{ isSingle ? 'Date' : 'Dates' }}</label>
            <DatePicker
              v-model:start="form.start"
              v-model:end="form.end"
              :single="isSingle"
              :holidays="holidays"
              :leaves="leaves"
            />
          </div>

          <div class="dates" v-if="selectedType && !(selectedType.single_day && !selectedType.half_day)">
            <div class="field">
              <label>{{ isSingle ? 'Portion' : 'First day' }}</label>
              <select v-model.number="form.dayPartStart" class="input">
                <option v-if="!selectedType?.half_day" :value="1">All day</option>
                <option :value="2">Morning</option>
                <option :value="3">Afternoon</option>
              </select>
            </div>
            <div class="field" v-if="!isSingle">
              <label>Last day</label>
              <select v-model.number="form.dayPartEnd" class="input">
                <option :value="1">All day</option>
                <option :value="2">Morning only</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label>Note (optional)</label>
            <input v-model="form.note" class="input" type="text" placeholder="e.g. family trip" />
          </div>

          <div v-if="formError" class="alert alert--error">{{ formError }}</div>
          <div v-if="formOk" class="alert alert--ok">{{ formOk }}</div>

          <button class="btn" type="submit" :disabled="submitting">
            {{ submitting ? 'Booking…' : 'Request leave' }}
          </button>
          <p class="note-hint muted" v-if="selectedType && !selectedType.deducts_allowance">
            {{ selectedType.name }} doesn’t count against your annual allowance.
          </p>
        </form>
      </article>
    </section>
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
.head h1 {
  font-size: clamp(2rem, 4vw, 2.8rem);
}
.grid {
  display: grid;
  grid-template-columns: 0.9fr 1.1fr;
  align-items: start;
  gap: 1.25rem;
  margin: 1.75rem 0;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.card {
  padding: 1.5rem;
}
.card h3 {
  font-size: 1.3rem;
  margin-bottom: 1rem;
}

/* balance */
.balance {
  display: flex;
  gap: 1.5rem;
  align-items: center;
}
.ring {
  --p: 0;
  flex: none;
  width: 132px;
  height: 132px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: conic-gradient(
    var(--accent) calc(var(--p) * 1%),
    var(--surface-2) 0
  );
  transition: background 0.6s var(--ease);
}
.ring-inner {
  width: 104px;
  height: 104px;
  border-radius: 999px;
  background: var(--surface);
  display: grid;
  place-items: center;
  text-align: center;
  box-shadow: var(--shadow);
}
.ring-inner strong {
  font-family: var(--font-display);
  font-size: 2.2rem;
  line-height: 1;
}
.ring-inner span {
  font-size: 0.74rem;
  color: var(--ink-mute);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.bal-meta {
  flex: 1;
}
.bal-meta ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.bal-meta li {
  display: flex;
  justify-content: space-between;
  padding: 0.5rem 0;
  border-bottom: 1px dashed var(--border);
  font-size: 0.95rem;
}
.bal-meta li:last-child {
  border-bottom: none;
}
.bal-meta b.accent {
  color: var(--accent-ink);
}

/* booking */
.types {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.type {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  cursor: pointer;
  font-weight: 600;
  font-size: 0.9rem;
  transition: all 0.18s var(--ease);
}
.type em {
  font-style: normal;
  color: var(--ink-mute);
  font-size: 0.78rem;
}
.type:hover {
  border-color: var(--accent);
}
.type.active {
  border-color: var(--accent);
  background: color-mix(in oklab, var(--accent) 14%, transparent);
}
.dates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.8rem;
}
form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.note-hint {
  font-size: 0.82rem;
  margin: 0;
}

/* list */
.list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.empty {
  padding: 1.5rem 0;
}
.rows {
  list-style: none;
  margin: 0.5rem 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.row {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.85rem 0;
  border-bottom: 1px solid var(--border);
}
.row:last-child {
  border-bottom: none;
}
.bar {
  width: 4px;
  align-self: stretch;
  border-radius: 999px;
  min-height: 34px;
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  flex: 1;
}
.row-main strong {
  font-weight: 600;
}
.row-note {
  font-size: 0.84rem;
}
.cost {
  font-variant-numeric: tabular-nums;
}
.badge {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--border);
}
.badge.new { background: color-mix(in oklab, #d99a1e 18%, var(--surface)); color: color-mix(in oklab, #d99a1e 70%, var(--ink)); }
.badge.approved { background: color-mix(in oklab, var(--teal) 16%, var(--surface)); color: color-mix(in oklab, var(--teal) 70%, var(--ink)); }
.badge.rejected, .badge.canceled { background: color-mix(in oklab, #d9483b 14%, var(--surface)); color: color-mix(in oklab, #d9483b 65%, var(--ink)); }
.badge.pended_revoke { background: color-mix(in oklab, #9333ea 16%, var(--surface)); color: color-mix(in oklab, #9333ea 70%, var(--ink)); }
.del {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface);
  cursor: pointer;
  font-size: 1.2rem;
  line-height: 1;
  color: var(--ink-mute);
  transition: all 0.18s var(--ease);
}
.del:hover {
  border-color: #d9483b;
  color: #d9483b;
}

@media (max-width: 820px) {
  .grid {
    grid-template-columns: 1fr;
  }
  .balance {
    flex-direction: column;
    text-align: center;
  }
}
</style>
