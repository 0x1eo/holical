<script setup lang="ts">
import { computed, onActivated, reactive, ref, watch } from 'vue';
import {
  api,
  type Balance,
  type Holiday,
  type Leave,
  type LeaveType,
  type TypeUsage,
} from '../api';
import { auth } from '../stores/auth';
import DatePicker from '../components/DatePicker.vue';

const year = new Date().getFullYear();

const balance = ref<Balance | null>(null);
const byType = ref<TypeUsage[]>([]);
const supervisors = ref<string[]>([]);
const department = ref<string | null>(null);
const leaveTypes = ref<LeaveType[]>([]);
const leaves = ref<Leave[]>([]);
const holidays = ref<Holiday[]>([]);
const loading = ref(true);

function fmtNum(n: number) {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });
}

const breakdown = computed(() => {
  const b = balance.value;
  if (!b) return [];
  const rows = [
    { label: 'Nominal allowance', value: b.nominal },
    { label: `Carried over from ${year - 1}`, value: b.carriedOver },
    { label: 'Individual adjustment', value: b.adjustment },
    { label: 'Start/end of employment', value: b.employment },
  ];
  if (b.accrued !== 0) rows.push({ label: 'Accrued to date', value: b.accrued });
  rows.push({ label: 'Used so far', value: -b.used });
  return rows;
});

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
  byType.value = b.byType;
  supervisors.value = b.supervisors;
  department.value = b.department;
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
        <p class="eyebrow mb-1">{{ year }} overview</p>
        <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Welcome, {{ auth.user?.name.split(' ')[0] }}.
        </h1>
        <p class="text-slate-500 dark:text-slate-400 mt-1">Track your balance, review bookings, and request time off.</p>
      </div>
    </header>

    <section class="card shadow-soft">
      <p class="eyebrow mb-6">Statistics</p>

      <div v-if="!balance" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div v-for="n in 4" :key="n" class="space-y-3">
          <div class="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded animate-pulse"></div>
          <div class="h-3 bg-slate-100 dark:bg-slate-800 rounded animate-pulse"></div>
          <div class="h-3 bg-slate-100 dark:bg-slate-800 rounded animate-pulse w-2/3"></div>
        </div>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 lg:divide-x divide-slate-100 dark:divide-slate-800">
        <div class="flex flex-col items-center justify-center text-center lg:pr-8">
          <span class="text-6xl font-bold tracking-tighter leading-none" :class="balance.remaining <= 0 ? 'text-rose-500' : 'text-slate-900 dark:text-white'">{{ fmtNum(balance.remaining) }}</span>
          <div class="w-full max-w-[9rem] h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-4 mb-3 overflow-hidden">
            <div class="h-full rounded-full transition-all duration-700 ease-out" :class="balance.remaining <= 0 ? 'bg-rose-500' : 'bg-brand-500'" :style="{ width: pct + '%' }"></div>
          </div>
          <p class="text-sm text-slate-500 dark:text-slate-400 leading-snug">
            Days available<br />out of <span class="font-semibold text-slate-700 dark:text-slate-300">{{ fmtNum(balance.allowance) }}</span> in allowance
          </p>
        </div>

        <div class="lg:px-8">
          <h3 class="flex items-center gap-1.5 text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">
            Allowance breakdown
            <span class="text-slate-300 dark:text-slate-600 cursor-help" title="Your nominal allowance, adjusted for carry-over, manual adjustments and any part-year employment, then reduced by what you've used.">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
            </span>
          </h3>
          <dl class="space-y-2">
            <div v-for="row in breakdown" :key="row.label" class="flex justify-between items-baseline text-sm gap-3">
              <dt class="text-slate-500 dark:text-slate-400 italic truncate">{{ row.label }}</dt>
              <dd class="font-semibold tabular-nums whitespace-nowrap" :class="row.value < 0 ? 'text-rose-500 dark:text-rose-400' : 'text-slate-900 dark:text-white'">{{ fmtNum(row.value) }}</dd>
            </div>
          </dl>
        </div>

        <div class="lg:px-8">
          <h3 class="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Used so far</h3>
          <dl v-if="byType.length" class="space-y-2">
            <div v-for="t in byType" :key="t.name" class="flex justify-between items-baseline text-sm gap-3">
              <dt class="flex items-center gap-2 min-w-0 text-slate-500 dark:text-slate-400 italic">
                <span class="w-2 h-2 rounded-full shrink-0" :style="{ background: t.color }"></span>
                <span class="truncate">{{ t.name }}</span>
              </dt>
              <dd class="font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                {{ fmtNum(t.used) }}<span v-if="t.cap != null" class="text-slate-400 dark:text-slate-500 font-normal"> out of {{ fmtNum(t.cap) }}</span>
              </dd>
            </div>
          </dl>
          <p v-else class="text-sm text-slate-400 dark:text-slate-500 italic">Nothing used yet this year.</p>
        </div>

        <div class="lg:px-8">
          <h3 class="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">Details</h3>
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between items-start gap-3">
              <dt class="text-slate-500 dark:text-slate-400 italic shrink-0">Supervisor</dt>
              <dd class="text-right min-w-0">
                <template v-if="supervisors.length">
                  <span v-for="s in supervisors" :key="s" class="block font-semibold text-brand-600 dark:text-brand-400 truncate">{{ s }}</span>
                </template>
                <span v-else class="text-slate-400 dark:text-slate-500">—</span>
              </dd>
            </div>
            <div class="flex justify-between items-baseline gap-3">
              <dt class="text-slate-500 dark:text-slate-400 italic">Department</dt>
              <dd class="font-semibold text-slate-900 dark:text-white text-right truncate">{{ department ?? '—' }}</dd>
            </div>
            <div class="flex justify-between items-baseline gap-3">
              <dt class="text-slate-500 dark:text-slate-400 italic">Allowance in {{ year }}</dt>
              <dd class="font-semibold text-slate-900 dark:text-white whitespace-nowrap">{{ fmtNum(balance.allowance) }} days</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <div class="grid lg:grid-cols-12 gap-8 items-start">
      <div class="lg:col-span-5 space-y-8">

        <section class="card space-y-6 shadow-soft hover:shadow-soft-lg transition-shadow">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Your bookings</h3>
            <span class="badge badge-neutral">{{ leaves.length }} total</span>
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
            <div class="w-14 h-14 bg-brand-50 dark:bg-brand-500/10 rounded-2xl flex items-center justify-center mx-auto text-brand-500 dark:text-brand-400">
              <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/></svg>
            </div>
            <p class="text-sm text-slate-500 dark:text-slate-400">Nothing booked yet. Your time off will appear here.</p>
          </div>

          <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
            <li v-for="l in leaves" :key="l.id" class="py-4 first:pt-0 last:pb-0 group flex items-center gap-4">
              <div class="w-1 self-stretch rounded-full" :style="{ background: l.color }"></div>
              <div class="flex-grow min-w-0">
                <div class="flex items-center gap-2 mb-0.5">
                  <span class="font-bold text-slate-900 dark:text-white truncate">{{ l.type_name }}</span>
                  <span class="badge flex-shrink-0" :class="{
                    'badge-warning': l.status === 'new',
                    'badge-success': l.status === 'approved',
                    'badge-danger': ['rejected', 'canceled'].includes(l.status),
                    'badge-info': l.status === 'pended_revoke'
                  }">{{ STATUS_LABEL[l.status] ?? l.status }}</span>
                </div>
                <div class="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2 gap-y-1">
                  <span>{{ fmt(l.date_start) }}<template v-if="l.date_end !== l.date_start"> to {{ fmt(l.date_end) }}</template></span>
                  <span class="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
                  <span class="font-bold text-slate-700 dark:text-slate-300">{{ Number(l.working_days) }} day(s)</span>
                </div>
                <p v-if="l.note" class="mt-1.5 text-xs italic text-slate-400 dark:text-slate-500 truncate">{{ l.note }}</p>
              </div>
              <button
                class="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-xl border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-rose-600 hover:border-rose-200 dark:hover:text-rose-400 dark:hover:border-rose-900/40 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                :title="`Cancel ${l.type_name}`"
                @click="onDelete(l.id)"
              >
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </li>
          </ul>
        </section>
      </div>

      <article class="lg:col-span-7 card shadow-soft hover:shadow-soft-lg transition-shadow">
        <p class="eyebrow mb-1">Request</p>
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
                class="px-4 py-2 rounded-xl border text-sm font-bold flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                :class="t.id === form.leaveTypeId
                  ? 'bg-brand-50 border-brand-500 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400 shadow-soft'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-brand-300 dark:hover:border-brand-700'"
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

              <div v-if="formError" class="notice notice-error">
                {{ formError }}
              </div>
              <div v-if="formOk" class="notice notice-success">
                {{ formOk }}
              </div>

              <div class="pt-4 space-y-4">
                <button class="btn btn-primary w-full !py-3.5" type="submit" :disabled="submitting">
                  <span v-if="submitting" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" aria-hidden="true"></span>
                  {{ submitting ? 'Booking...' : 'Request leave' }}
                </button>
                <p v-if="selectedType && !selectedType.deducts_allowance" class="text-xs text-slate-400 dark:text-slate-500 text-center italic">
                  Note: {{ selectedType.name }} doesn't count against your annual allowance.
                </p>
              </div>
            </div>
          </div>
        </form>
      </article>
    </div>
  </div>
</template>
