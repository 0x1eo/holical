<script setup lang="ts">
import { computed, onActivated, ref } from 'vue';
import { api, type Leave } from '../api';

const mine = ref<Leave[]>([]);
const toApprove = ref<Leave[]>([]);
const loading = ref(true);
const msg = ref('');
const deptFilter = ref('');

const approveDepts = computed(() => {
  const seen = new Map<number, string>();
  let hasNone = false;
  for (const l of toApprove.value) {
    if (l.department_id == null) hasNone = true;
    else if (!seen.has(l.department_id)) seen.set(l.department_id, l.department_name ?? `Team ${l.department_id}`);
  }
  const opts = [...seen.entries()]
    .map(([id, name]) => ({ value: String(id), label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  if (hasNone) opts.push({ value: 'none', label: 'Unassigned' });
  return opts;
});

const filteredToApprove = computed(() => {
  if (deptFilter.value === '') return toApprove.value;
  if (deptFilter.value === 'none') return toApprove.value.filter((l) => l.department_id == null);
  const id = Number(deptFilter.value);
  return toApprove.value.filter((l) => l.department_id === id);
});

const STATUS_LABEL: Record<string, string> = {
  new: 'Pending', approved: 'Approved', rejected: 'Rejected',
  pended_revoke: 'Revoke pending', canceled: 'Cancelled',
};

const STATUS_BADGE: Record<string, string> = {
  new: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger',
  pended_revoke: 'badge-info', canceled: 'badge-danger',
};

async function load() {
  loading.value = true;
  const r = await api.requests();
  mine.value = r.mine;
  toApprove.value = r.toApprove;
  loading.value = false;
}

function fmt(l: Leave) {
  const s = new Date(l.date_start + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  if (l.date_start === l.date_end) return s;
  const e = new Date(l.date_end + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return `${s} to ${e}`;
}

async function act(fn: () => Promise<any>, label: string) {
  msg.value = '';
  try { await fn(); msg.value = label; await load(); }
  catch (e: any) { msg.value = e?.message ?? 'Action failed'; }
}

onActivated(load);
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="eyebrow mb-1">Requests</p>
      <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">Time off requests</h1>
      <p class="text-slate-500 dark:text-slate-400 mt-1">Track your own leave and act on requests awaiting your decision.</p>
    </header>

    <div v-if="msg" class="notice notice-success" role="status" aria-live="polite">
      {{ msg }}
    </div>

    <section v-if="toApprove.length" class="card space-y-6">
      <div class="flex items-center gap-3">
        <span class="w-9 h-9 shrink-0 rounded-xl bg-accent-100 text-accent-600 dark:bg-accent-500/15 dark:text-accent-300 flex items-center justify-center" aria-hidden="true">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/></svg>
        </span>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Awaiting your decision</h2>
        <span class="badge badge-accent">{{ toApprove.length }}</span>
        <select v-if="approveDepts.length > 1" v-model="deptFilter" aria-label="Filter by team" class="input !py-1.5 !px-3 !w-44 !text-xs font-bold ml-auto">
          <option value="">All teams</option>
          <option v-for="o in approveDepts" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </div>

      <ul class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="l in filteredToApprove" :key="l.id" class="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-4">
          <div class="w-1 self-stretch rounded-full hidden sm:block" :style="{ background: l.color }"></div>
          <div class="flex-grow min-w-0">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-bold text-slate-900 dark:text-white">{{ l.user_name }}</span>
              <span class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
              <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">{{ l.type_name }}</span>
            </div>
            <div class="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span>{{ fmt(l) }}</span>
              <span class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
              <span class="font-bold text-slate-700 dark:text-slate-300">{{ Number(l.working_days) }} day(s)</span>
            </div>
            <p v-if="l.note" class="mt-2 text-sm italic text-slate-400 dark:text-slate-500">{{ l.note }}</p>
          </div>
          <div class="flex items-center gap-2 mt-2 sm:mt-0">
            <button class="btn btn-primary btn-sm" @click="act(() => api.approve(l.id), 'Approved')">Approve</button>
            <button class="btn btn-ghost btn-sm" @click="act(() => api.reject(l.id), 'Rejected')">Reject</button>
          </div>
        </li>
      </ul>
    </section>

    <section class="card space-y-6">
      <h2 class="text-xl font-bold text-slate-900 dark:text-white">My requests</h2>

      <div v-if="loading" class="py-12 flex justify-center" role="status" aria-label="Loading requests">
        <div class="w-8 h-8 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin"></div>
      </div>

      <div v-else-if="!mine.length" class="py-12 text-center space-y-6">
        <div class="w-16 h-16 bg-brand-50 dark:bg-brand-500/10 rounded-2xl flex items-center justify-center mx-auto text-brand-500 dark:text-brand-400" aria-hidden="true">
          <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div class="space-y-3">
          <p class="text-slate-500 dark:text-slate-400">No requests yet.</p>
          <RouterLink class="btn btn-primary btn-sm" :to="{ name: 'dashboard' }">Book time off</RouterLink>
        </div>
      </div>

      <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="l in mine" :key="l.id" class="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-4">
          <div class="w-1 self-stretch rounded-full hidden sm:block" :style="{ background: l.color }"></div>
          <div class="flex-grow min-w-0">
            <div class="flex items-center gap-3 mb-1">
              <span class="font-bold text-slate-900 dark:text-white">{{ l.type_name }}</span>
              <span class="badge" :class="STATUS_BADGE[l.status] ?? 'badge-neutral'">{{ STATUS_LABEL[l.status] }}</span>
            </div>
            <div class="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span>{{ fmt(l) }}</span>
              <span class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
              <span class="font-bold text-slate-700 dark:text-slate-300">{{ Number(l.working_days) }} day(s)</span>
            </div>
          </div>
          <div class="flex items-center gap-2 mt-2 sm:mt-0">
            <button v-if="['new','approved'].includes(l.status)" class="btn btn-ghost btn-sm"
                    @click="act(() => api.cancel(l.id), 'Cancelled')">Cancel</button>
            <button v-if="l.status === 'approved'" class="btn btn-ghost btn-sm"
                    @click="act(() => api.revoke(l.id), 'Revoke requested')">Revoke</button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
