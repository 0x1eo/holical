<script setup lang="ts">
import { onActivated, ref } from 'vue';
import { api, type Leave } from '../api';

const mine = ref<Leave[]>([]);
const toApprove = ref<Leave[]>([]);
const loading = ref(true);
const msg = ref('');

const STATUS_LABEL: Record<string, string> = {
  new: 'Pending', approved: 'Approved', rejected: 'Rejected',
  pended_revoke: 'Revoke pending', canceled: 'Cancelled',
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
  return `${s} → ${e}`;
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
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">Requests</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Time off requests</h1>
    </header>

    <div v-if="msg" class="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400">
      {{ msg }}
    </div>

    <section v-if="toApprove.length" class="card space-y-6">
      <div class="flex items-center gap-3">
        <h3 class="text-xl font-bold text-slate-900 dark:text-white">Awaiting your decision</h3>
        <span class="bg-brand-600 text-white text-[0.7rem] font-black px-2 py-0.5 rounded-full">{{ toApprove.length }}</span>
      </div>

      <ul class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="l in toApprove" :key="l.id" class="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-4">
          <div class="w-1 self-stretch rounded-full hidden sm:block" :style="{ background: l.color }"></div>
          <div class="flex-grow min-w-0">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-bold text-slate-900 dark:text-white">{{ l.user_name }}</span>
              <span class="text-xs text-slate-400 dark:text-slate-500">·</span>
              <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">{{ l.type_name }}</span>
            </div>
            <div class="text-sm text-slate-500 dark:text-slate-400">
              {{ fmt(l) }} · <span class="font-bold text-slate-700 dark:text-slate-300">{{ Number(l.working_days) }} day(s)</span>
            </div>
            <p v-if="l.note" class="mt-2 text-sm italic text-slate-400 dark:text-slate-500">“{{ l.note }}”</p>
          </div>
          <div class="flex items-center gap-2 mt-2 sm:mt-0">
            <button class="btn btn-primary sm !py-1.5" @click="act(() => api.approve(l.id), 'Approved')">Approve</button>
            <button class="btn btn-ghost sm !py-1.5" @click="act(() => api.reject(l.id), 'Rejected')">Reject</button>
          </div>
        </li>
      </ul>
    </section>

    <section class="card space-y-6">
      <h3 class="text-xl font-bold text-slate-900 dark:text-white">My requests</h3>
      
      <div v-if="!loading && !mine.length" class="py-12 text-center space-y-6">
        <div class="w-16 h-16 bg-slate-50 dark:bg-slate-900 rounded-3xl flex items-center justify-center mx-auto text-slate-300 dark:text-slate-700">
          <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div class="space-y-2">
          <p class="text-slate-500 dark:text-slate-400">No requests yet.</p>
          <RouterLink class="btn btn-ghost sm" :to="{ name: 'dashboard' }">Book time off</RouterLink>
        </div>
      </div>

      <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="l in mine" :key="l.id" class="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-4">
          <div class="w-1 self-stretch rounded-full hidden sm:block" :style="{ background: l.color }"></div>
          <div class="flex-grow min-w-0">
            <div class="flex items-center gap-3 mb-1">
              <span class="font-bold text-slate-900 dark:text-white">{{ l.type_name }}</span>
              <span class="text-[0.65rem] font-black px-1.5 py-0.5 rounded uppercase" :class="{
                'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400': l.status === 'new',
                'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400': l.status === 'approved',
                'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400': ['rejected', 'canceled'].includes(l.status),
                'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400': l.status === 'pended_revoke'
              }">{{ STATUS_LABEL[l.status] }}</span>
            </div>
            <div class="text-sm text-slate-500 dark:text-slate-400">
              {{ fmt(l) }} · <span class="font-bold text-slate-700 dark:text-slate-300">{{ Number(l.working_days) }} day(s)</span>
            </div>
          </div>
          <div class="flex items-center gap-2 mt-2 sm:mt-0">
            <button v-if="['new','approved'].includes(l.status)" class="btn btn-ghost sm !py-1.5"
                    @click="act(() => api.cancel(l.id), 'Cancelled')">Cancel</button>
            <button v-if="l.status === 'approved'" class="btn btn-ghost sm !py-1.5"
                    @click="act(() => api.revoke(l.id), 'Revoke requested')">Revoke</button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
