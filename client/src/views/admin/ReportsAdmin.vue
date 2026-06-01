<script setup lang="ts">
import { ref, computed, onActivated } from 'vue';
import { api, type Department } from '../../api';

interface AllowanceRow {
  name: string;
  email: string;
  department: string;
  allowance: number;
  used: number;
  remaining: number;
}

interface LeaveRow {
  name: string;
  email: string;
  department: string;
  type: string;
  date_start: string;
  date_end: string;
  working_days: string;
  status: string;
}

const currentYear = new Date().getFullYear();

const departments = ref<Department[]>([]);
const error = ref('');

// allowance report
const allowanceYear = ref<number>(currentYear);
const allowanceDept = ref<string>('');
const allowanceRows = ref<AllowanceRow[]>([]);
const allowanceLoading = ref(false);

// leaves report
const leavesStart = ref<string>(`${currentYear}-01-01`);
const leavesEnd = ref<string>(`${currentYear}-12-31`);
const leavesDept = ref<string>('');
const leavesRows = ref<LeaveRow[]>([]);
const leavesLoading = ref(false);
const leavesRan = ref(false);

async function loadDepartments() {
  try {
    const d = await api.departments();
    departments.value = d.departments;
  } catch (e: any) {
    error.value = e.message;
  }
}

async function runAllowance() {
  error.value = '';
  allowanceLoading.value = true;
  try {
    const dept = allowanceDept.value === '' ? undefined : Number(allowanceDept.value);
    const res = await api.reportAllowance(Number(allowanceYear.value), dept);
    allowanceRows.value = res.rows as AllowanceRow[];
  } catch (e: any) {
    error.value = e.message;
  } finally {
    allowanceLoading.value = false;
  }
}

async function runLeaves() {
  error.value = '';
  leavesLoading.value = true;
  try {
    const dept = leavesDept.value === '' ? undefined : Number(leavesDept.value);
    const res = await api.reportLeaves(leavesStart.value, leavesEnd.value, dept);
    leavesRows.value = res.rows as LeaveRow[];
    leavesRan.value = true;
  } catch (e: any) {
    error.value = e.message;
  } finally {
    leavesLoading.value = false;
  }
}

const allowanceCsvHref = computed(() => {
  const dept = allowanceDept.value === '' ? '' : `&department=${allowanceDept.value}`;
  return `/api/reports/allowance?year=${allowanceYear.value}${dept}&format=csv`;
});

const leavesCsvHref = computed(() => {
  const dept = leavesDept.value === '' ? '' : `&department=${leavesDept.value}`;
  return `/api/reports/leaves?start=${leavesStart.value}&end=${leavesEnd.value}${dept}&format=csv`;
});

onActivated(async () => {
  await loadDepartments();
  await runAllowance();
});
</script>

<template>
  <div class="rise">
    <header class="head">
      <p class="kicker">Insights</p>
      <h1>Reports</h1>
    </header>

    <p v-if="error" class="alert alert--error">{{ error }}</p>

    <section class="card">
      <h2 class="card-title">Allowance report</h2>
      <form class="filters" @submit.prevent="runAllowance">
        <div class="field">
          <label>Year</label>
          <input class="input" type="number" v-model.number="allowanceYear" />
        </div>
        <div class="field">
          <label>Department</label>
          <select class="input" v-model="allowanceDept">
            <option value="">All departments</option>
            <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          </select>
        </div>
        <div class="field actions">
          <button class="btn" type="submit">Run</button>
          <a class="btn btn--ghost" :href="allowanceCsvHref" download>Download CSV</a>
        </div>
      </form>

      <p v-if="allowanceLoading" class="muted">Loading…</p>
      <template v-else>
        <p class="muted count">
          {{ allowanceRows.length }} row{{ allowanceRows.length === 1 ? '' : 's' }}
        </p>
        <p v-if="!allowanceRows.length" class="muted">No allowance data for this selection.</p>
        <table v-else>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Department</th>
              <th>Allowance</th>
              <th>Used</th>
              <th>Remaining</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in allowanceRows" :key="i">
              <td>{{ r.name }}</td>
              <td>{{ r.email }}</td>
              <td>{{ r.department }}</td>
              <td>{{ r.allowance }}</td>
              <td>{{ r.used }}</td>
              <td>{{ r.remaining }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </section>

    <section class="card">
      <h2 class="card-title">Leaves report</h2>
      <form class="filters" @submit.prevent="runLeaves">
        <div class="field">
          <label>Start</label>
          <input class="input" type="date" v-model="leavesStart" />
        </div>
        <div class="field">
          <label>End</label>
          <input class="input" type="date" v-model="leavesEnd" />
        </div>
        <div class="field">
          <label>Department</label>
          <select class="input" v-model="leavesDept">
            <option value="">All departments</option>
            <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          </select>
        </div>
        <div class="field actions">
          <button class="btn" type="submit">Run</button>
          <a class="btn btn--ghost" :href="leavesCsvHref" download>Download CSV</a>
        </div>
      </form>

      <p v-if="leavesLoading" class="muted">Loading…</p>
      <template v-else-if="leavesRan">
        <p class="muted count">
          {{ leavesRows.length }} row{{ leavesRows.length === 1 ? '' : 's' }}
        </p>
        <p v-if="!leavesRows.length" class="muted">No leaves found for this range.</p>
        <table v-else>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Dates</th>
              <th>Days</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in leavesRows" :key="i">
              <td>{{ r.name }}</td>
              <td>{{ r.type }}</td>
              <td>{{ r.date_start }} → {{ r.date_end }}</td>
              <td>{{ r.working_days }}</td>
              <td><span class="tag">{{ r.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </template>
      <p v-else class="muted">Choose a range and run the report.</p>
    </section>
  </div>
</template>

<style scoped>
.kicker {
  text-transform: uppercase;
  letter-spacing: .2em;
  font-size: .72rem;
  font-weight: 700;
  color: var(--accent-ink);
  margin: 0 0 .4rem;
}
.head h1 {
  font-size: clamp(2rem, 4vw, 2.6rem);
  margin-bottom: 1.5rem;
}
.card {
  padding: 1.5rem;
  margin-bottom: 1.25rem;
}

.card-title {
  font-size: 1.1rem;
  margin: 0 0 1rem;
  color: var(--ink);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 1rem;
  margin-bottom: 1.25rem;
}
.filters .field {
  min-width: 160px;
}
.filters .actions {
  flex-direction: row;
  align-items: center;
  gap: .6rem;
}

.count {
  margin: 0 0 .75rem;
}

table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  text-align: left;
  padding: .5rem;
  border-bottom: 1px solid var(--border);
  color: var(--ink);
}
th {
  font-size: .72rem;
  text-transform: uppercase;
  letter-spacing: .12em;
  color: var(--ink-mute);
  font-weight: 700;
}
tbody tr:hover {
  background: var(--surface-2);
}
</style>
