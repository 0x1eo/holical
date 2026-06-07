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

const STATUS_LABEL: Record<string, string> = {
  new: 'Pending', approved: 'Approved', rejected: 'Rejected',
  pended_revoke: 'Revoke pending', canceled: 'Cancelled',
};

const STATUS_BADGE: Record<string, string> = {
  new: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger',
  pended_revoke: 'badge-info', canceled: 'badge-danger',
};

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
  <div class="space-y-12">
    <header>
      <p class="eyebrow mb-1">Insights</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Reports</h1>
      <p class="text-slate-500 dark:text-slate-400 mt-2">Allowance usage and leave activity across the team — filter, review and export.</p>
    </header>

    <div v-if="error" class="notice notice-error">
      {{ error }}
    </div>

    <!-- Allowance Report Section -->
    <section class="space-y-6">
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><rect x="7" y="11" width="3" height="7" rx="0.5"/><rect x="13" y="7" width="3" height="11" rx="0.5"/></svg>
          </div>
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Allowance report</h2>
            <p class="text-sm text-slate-500 dark:text-slate-400">Allocated, used and remaining days per person.</p>
          </div>
        </div>
        <form class="flex flex-wrap items-end gap-3" @submit.prevent="runAllowance">
          <div class="space-y-1.5">
            <label class="label !mb-0 !text-[0.65rem] !font-bold !uppercase !tracking-widest !text-slate-400 dark:!text-slate-500">Year</label>
            <input class="input !py-1.5 !px-3 !w-24 !text-xs font-bold" type="number" v-model.number="allowanceYear" />
          </div>
          <div class="space-y-1.5">
            <label class="label !mb-0 !text-[0.65rem] !font-bold !uppercase !tracking-widest !text-slate-400 dark:!text-slate-500">Department</label>
            <select class="input !py-1.5 !px-3 !w-40 !text-xs font-bold" v-model="allowanceDept">
              <option value="">All departments</option>
              <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
            </select>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary !py-1.5 !px-4 !text-xs font-bold uppercase" type="submit">Run</button>
            <a class="btn btn-ghost !py-1.5 !px-4 !text-xs font-bold uppercase" :href="allowanceCsvHref" download>CSV</a>
          </div>
        </form>
      </div>

      <div class="card !p-0 overflow-hidden min-h-[200px]">
        <div v-if="allowanceLoading" class="p-20 text-center space-y-4">
          <div class="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto"></div>
          <p class="text-sm text-slate-400 font-medium italic">Generating allowance report…</p>
        </div>

        <template v-else>
          <div class="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-3">
            <span class="badge badge-brand">{{ allowanceRows.length }} {{ allowanceRows.length === 1 ? 'row' : 'rows' }}</span>
            <span class="text-xs font-medium text-slate-400 dark:text-slate-500">Year {{ allowanceYear }}</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Department</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Allowance</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Used</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Remaining</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr v-for="(r, i) in allowanceRows" :key="i" class="hover:bg-brand-50/40 dark:hover:bg-brand-500/[0.06] transition-colors">
                  <td class="px-6 py-4">
                    <div class="text-sm font-bold text-slate-900 dark:text-white">{{ r.name }}</div>
                    <div class="text-[0.7rem] text-slate-400 dark:text-slate-500 font-mono">{{ r.email }}</div>
                  </td>
                  <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{{ r.department }}</td>
                  <td class="px-6 py-4 text-sm font-mono text-right text-slate-500 dark:text-slate-400">{{ r.allowance }}</td>
                  <td class="px-6 py-4 text-sm font-mono text-right text-slate-500 dark:text-slate-400">{{ r.used }}</td>
                  <td class="px-6 py-4 text-sm font-mono text-right font-bold text-brand-600 dark:text-brand-400">{{ r.remaining }}</td>
                </tr>
                <tr v-if="!allowanceRows.length">
                  <td colspan="5" class="px-6 py-16">
                    <div class="flex flex-col items-center gap-3 text-center">
                      <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-300 dark:text-slate-600">
                        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><rect x="7" y="11" width="3" height="7" rx="0.5"/><rect x="13" y="7" width="3" height="11" rx="0.5"/></svg>
                      </div>
                      <p class="text-sm text-slate-500 dark:text-slate-400">No allowance data for this selection.</p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </section>

    <!-- Leaves Report Section -->
    <section class="space-y-6">
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-accent-100 dark:bg-accent-500/15 text-accent-600 dark:text-accent-400 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          </div>
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Leaves report</h2>
            <p class="text-sm text-slate-500 dark:text-slate-400">Every leave entry within a chosen date range.</p>
          </div>
        </div>
        <form class="flex flex-wrap items-end gap-3" @submit.prevent="runLeaves">
          <div class="space-y-1.5">
            <label class="label !mb-0 !text-[0.65rem] !font-bold !uppercase !tracking-widest !text-slate-400 dark:!text-slate-500">Start</label>
            <input class="input !py-1.5 !px-3 !w-32 !text-xs font-bold" type="date" v-model="leavesStart" />
          </div>
          <div class="space-y-1.5">
            <label class="label !mb-0 !text-[0.65rem] !font-bold !uppercase !tracking-widest !text-slate-400 dark:!text-slate-500">End</label>
            <input class="input !py-1.5 !px-3 !w-32 !text-xs font-bold" type="date" v-model="leavesEnd" />
          </div>
          <div class="space-y-1.5">
            <label class="label !mb-0 !text-[0.65rem] !font-bold !uppercase !tracking-widest !text-slate-400 dark:!text-slate-500">Department</label>
            <select class="input !py-1.5 !px-3 !w-40 !text-xs font-bold" v-model="leavesDept">
              <option value="">All departments</option>
              <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
            </select>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary !py-1.5 !px-4 !text-xs font-bold uppercase" type="submit">Run</button>
            <a class="btn btn-ghost !py-1.5 !px-4 !text-xs font-bold uppercase" :href="leavesCsvHref" download>CSV</a>
          </div>
        </form>
      </div>

      <div class="card !p-0 overflow-hidden min-h-[200px]">
        <div v-if="leavesLoading" class="p-20 text-center space-y-4">
          <div class="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto"></div>
          <p class="text-sm text-slate-400 font-medium italic">Generating leaves report…</p>
        </div>
        
        <template v-else-if="leavesRan">
          <div class="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-3">
            <span class="badge badge-accent">{{ leavesRows.length }} {{ leavesRows.length === 1 ? 'row' : 'rows' }}</span>
            <span class="text-xs font-medium text-slate-400 dark:text-slate-500 font-mono whitespace-nowrap">{{ leavesStart }} → {{ leavesEnd }}</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Type</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Dates</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Days</th>
                  <th class="px-6 py-3 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                <tr v-for="(r, i) in leavesRows" :key="i" class="hover:bg-accent-50/40 dark:hover:bg-accent-500/[0.06] transition-colors">
                  <td class="px-6 py-4">
                    <div class="text-sm font-bold text-slate-900 dark:text-white">{{ r.name }}</div>
                  </td>
                  <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{{ r.type }}</td>
                  <td class="px-6 py-4 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {{ r.date_start }} <span class="mx-1 text-slate-300 dark:text-slate-600">→</span> {{ r.date_end }}
                  </td>
                  <td class="px-6 py-4 text-sm font-mono text-right text-slate-500 dark:text-slate-400">{{ r.working_days }}</td>
                  <td class="px-6 py-4">
                    <span class="badge" :class="STATUS_BADGE[r.status] || 'badge-neutral'">{{ STATUS_LABEL[r.status] || r.status }}</span>
                  </td>
                </tr>
                <tr v-if="!leavesRows.length">
                  <td colspan="5" class="px-6 py-16">
                    <div class="flex flex-col items-center gap-3 text-center">
                      <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-300 dark:text-slate-600">
                        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                      </div>
                      <p class="text-sm text-slate-500 dark:text-slate-400">No leaves found for this range.</p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <div v-else class="p-20 text-center space-y-4">
          <div class="w-12 h-12 bg-accent-50 dark:bg-accent-500/10 rounded-2xl flex items-center justify-center mx-auto text-accent-400 dark:text-accent-500">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
          </div>
          <p class="text-sm text-slate-400 dark:text-slate-500 font-medium">Choose a range and run the report.</p>
        </div>
      </div>
    </section>
  </div>
</template>
