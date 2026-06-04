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

watch(
  () => form.leaveTypeId,
  () => {
    form.start = '';
    form.end = '';
    form.dayPartStart = 1;
    form.dayPartEnd = 1;
  },
);

function onTypeKey(e: KeyboardEvent) {
  const nav = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!nav.includes(e.key)) return;
  const types = leaveTypes.value;
  if (!types.length) return;
  e.preventDefault();
  let i = types.findIndex((t) => t.id === form.leaveTypeId);
  if (i < 0) i = 0;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = (i + 1) % types.length;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = (i - 1 + types.length) % types.length;
  else if (e.key === 'Home') i = 0;
  else if (e.key === 'End') i = types.length - 1;
  form.leaveTypeId = types[i].id;
  (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]')[i]?.focus();
}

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
      ? `Requested ${res.leave.type_name}: ${Number(res.leave.working_days)} day(s), awaiting approval.`
      : `Booked ${res.leave.type_name}: ${Number(res.leave.working_days)} day(s).`;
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
  <div class="space-y-10">
    <header class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">{{ year }} overview</p>
        <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Welcome, {{ auth.user?.name.split(' ')[0] }}.
        </h1>
      </div>
    </header>

    <div class="grid lg:grid-cols-12 gap-8 items-start">
      <div class="lg:col-span-5 space-y-8">
        <!-- Balance Card -->
        <article class="card flex items-center gap-8 overflow-hidden relative">
          <!-- Decorative subtle ring in background -->
          <div class="absolute -right-10 -bottom-10 w-40 h-40 bg-brand-500/5 rounded-full blur-3xl" aria-hidden="true"></div>
          
          <div class="relative flex-shrink-0">
            <svg class="w-32 h-32 transform -rotate-90">
              <circle
                class="text-slate-100 dark:text-slate-800"
                stroke-width="10"
                stroke="currentColor"
                fill="transparent"
                r="56"
                cx="64"
                cy="64"
              />
              <circle
                class="transition-all duration-1000 ease-out"
                :class="(balance?.remaining ?? 1) <= 0 ? 'text-red-500' : 'text-brand-500'"
                stroke-width="10"
                :stroke-dasharray="351.85"
                :stroke-dashoffset="351.85 - (351.85 * pct) / 100"
                stroke-linecap="round"
                stroke="currentColor"
                fill="transparent"
                r="56"
                cx="64"
                cy="64"
              />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span class="text-3xl font-black text-slate-900 dark:text-white leading-none">{{ balance?.remaining ?? '–' }}</span>
              <span class="text-[0.6rem] font-bold uppercase tracking-tighter text-slate-400 dark:text-slate-500 mt-1">days left</span>
            </div>
          </div>

          <div class="flex-grow">
            <h3 class="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">Annual allowance</h3>
            <div class="space-y-3">
              <div v-for="item in [
                { label: 'Allowance', val: balance?.allowance, color: '' },
                { label: 'Used', val: balance?.used, color: '' },
                { label: 'Remaining', val: balance?.remaining, color: 'text-brand-600 dark:text-brand-400 font-bold' }
              ]" :key="item.label" class="flex justify-between items-center text-sm border-b border-slate-50 dark:border-slate-800 pb-2 last:border-0 last:pb-0">
                <span class="text-slate-600 dark:text-slate-400">{{ item.label }}</span>
                <span class="text-slate-900 dark:text-white" :class="item.color">{{ item.val ?? '–' }}</span>
              </div>
            </div>
          </div>
        </article>

        <!-- Bookings List -->
        <section class="card space-y-6">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Your bookings</h3>
            <span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-full text-[0.7rem] font-bold text-slate-500 dark:text-slate-400 uppercase">{{ leaves.length }} total</span>
          </div>

          <div v-if="loading && !balance" class="space-y-4" aria-hidden="true">
            <div v-for="n in 3" :key="n" class="flex items-center gap-4">
              <div class="w-1 h-10 bg-slate-100 dark:bg-slate-800 rounded-full"></div>
              <div class="flex-grow space-y-2">
                <div class="h-4 bg-slate-100 dark:bg-slate-800 rounded w-1/3"></div>
                <div class="h-3 bg-slate-100 dark:bg-slate-800 rounded w-1/2"></div>
              </div>
            </div>
          </div>

          <div v-else-if="!leaves.length" class="py-10 text-center space-y-4">
            <div class="w-12 h-12 bg-slate-50 dark:bg-slate-900 rounded-2xl flex items-center justify-center mx-auto text-slate-300 dark:text-slate-700">
              <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/></svg>
            </div>
            <p class="text-sm text-slate-500 dark:text-slate-400">Nothing booked yet. Your time off will appear here.</p>
          </div>

          <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
            <li v-for="l in leaves" :key="l.id" class="py-4 first:pt-0 last:pb-0 group flex items-center gap-4">
              <div class="w-1 self-stretch rounded-full" :style="{ background: l.color }"></div>
              <div class="flex-grow min-w-0">
                <div class="flex items-center gap-2 mb-0.5">
                  <span class="font-bold text-slate-900 dark:text-white truncate">{{ l.type_name }}</span>
                  <span class="flex-shrink-0 text-[0.65rem] font-black px-1.5 py-0.5 rounded uppercase" :class="{
                    'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400': l.status === 'new',
                    'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400': l.status === 'approved',
                    'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400': ['rejected', 'canceled'].includes(l.status),
                    'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400': l.status === 'pended_revoke'
                  }">{{ STATUS_LABEL[l.status] ?? l.status }}</span>
                </div>
                <div class="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2 gap-y-1">
                  <span>{{ fmt(l.date_start) }}<template v-if="l.date_end !== l.date_start"> → {{ fmt(l.date_end) }}</template></span>
                  <span class="font-bold text-slate-400 dark:text-slate-600">·</span>
                  <span class="font-bold text-slate-700 dark:text-slate-300">{{ Number(l.working_days) }} day(s)</span>
                </div>
                <p v-if="l.note" class="mt-1.5 text-xs italic text-slate-400 dark:text-slate-500 truncate">“{{ l.note }}”</p>
              </div>
              <button
                class="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100"
                :title="`Cancel ${l.type_name}`"
                @click="onDelete(l.id)"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </li>
          </ul>
        </section>
      </div>

      <!-- Booking Form -->
      <article class="lg:col-span-7 card">
        <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-6">Book time off</h3>
        
        <form class="space-y-6" @submit.prevent="onBook">
          <div class="space-y-3">
            <label class="label">Leave Type</label>
            <div class="flex flex-wrap gap-2" role="radiogroup" @keydown="onTypeKey">
              <button
                v-for="t in leaveTypes"
                :key="t.id"
                type="button"
                role="radio"
                :aria-checked="t.id === form.leaveTypeId"
                :tabindex="t.id === form.leaveTypeId ? 0 : -1"
                class="px-4 py-2 rounded-xl border text-sm font-bold flex items-center gap-2 transition-all"
                :class="t.id === form.leaveTypeId 
                  ? 'bg-brand-50 border-brand-500 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400' 
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'"
                @click="form.leaveTypeId = t.id"
              >
                <div class="w-2 h-2 rounded-full" :style="{ background: t.color }"></div>
                {{ t.name }}
                <span v-if="t.half_day || t.single_day" class="text-[0.65rem] opacity-60 uppercase tracking-tighter ml-1">
                  {{ t.half_day ? '½ day' : '1 day' }}
                </span>
              </button>
            </div>
          </div>

          <div class="grid sm:grid-cols-2 gap-8 items-start">
            <div class="space-y-1.5">
              <label class="label">{{ isSingle ? 'Select Date' : 'Select Dates' }}</label>
              <DatePicker
                v-model:start="form.start"
                v-model:end="form.end"
                :single="isSingle"
                :holidays="holidays"
                :leaves="leaves"
              />
            </div>

            <div class="space-y-6">
              <div v-if="selectedType && !(selectedType.single_day && !selectedType.half_day)" class="grid grid-cols-2 gap-4">
                <div class="space-y-1.5">
                  <label for="part-start" class="label">{{ isSingle ? 'Portion' : 'First day' }}</label>
                  <select id="part-start" v-model.number="form.dayPartStart" class="input">
                    <option v-if="!selectedType?.half_day" :value="1">All day</option>
                    <option :value="2">Morning</option>
                    <option :value="3">Afternoon</option>
                  </select>
                </div>
                <div v-if="!isSingle" class="space-y-1.5">
                  <label for="part-end" class="label">Last day</label>
                  <select id="part-end" v-model.number="form.dayPartEnd" class="input">
                    <option :value="1">All day</option>
                    <option :value="2">Morning only</option>
                  </select>
                </div>
              </div>

              <div class="space-y-1.5">
                <label for="note" class="label">Note (optional)</label>
                <textarea id="note" v-model="form.note" class="input min-h-[100px] resize-none" placeholder="e.g. family trip"></textarea>
              </div>

              <div v-if="formError" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400">
                {{ formError }}
              </div>
              <div v-if="formOk" class="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                {{ formOk }}
              </div>

              <div class="pt-4 space-y-4">
                <button class="btn btn-primary w-full py-3.5" type="submit" :disabled="submitting">
                  <span v-if="submitting" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" aria-hidden="true"></span>
                  {{ submitting ? 'Booking…' : 'Request leave' }}
                </button>
                <p v-if="selectedType && !selectedType.deducts_allowance" class="text-xs text-slate-400 dark:text-slate-500 text-center italic">
                  Note: {{ selectedType.name }} doesn’t count against your annual allowance.
                </p>
              </div>
            </div>
          </div>
        </form>
      </article>
    </div>
  </div>
</template>
