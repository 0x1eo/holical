<script setup lang="ts">
import { onActivated, reactive, ref } from 'vue';
import { api, type LeaveType } from '../../api';

type Period = 'none' | 'month' | 'year';

interface FormState {
  name: string;
  color: string;
  deducts_allowance: boolean;
  auto_approve: boolean;
  half_day: boolean;
  single_day: boolean;
  limit_period: Period;
  limit_count: number;
}

const types = ref<LeaveType[]>([]);
const loading = ref(false);
const error = ref('');
const ok = ref('');

const showAdd = ref(false);
const editingId = ref<number | null>(null);
const saving = ref(false);

function blankForm(): FormState {
  return {
    name: '',
    color: '#14b8a6',
    deducts_allowance: true,
    auto_approve: true,
    half_day: false,
    single_day: false,
    limit_period: 'none',
    limit_count: 1,
  };
}

const addForm = reactive<FormState>(blankForm());
const editForm = reactive<FormState>(blankForm());

function clearMessages() {
  error.value = '';
  ok.value = '';
}

async function load() {
  loading.value = true;
  try {
    types.value = (await api.leaveTypes()).leaveTypes;
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function toPayload(f: FormState) {
  return {
    name: f.name.trim(),
    color: f.color,
    deducts_allowance: f.deducts_allowance,
    auto_approve: f.auto_approve,
    half_day: f.half_day,
    single_day: f.single_day,
    limit_period: f.limit_period === 'none' ? null : f.limit_period,
    limit_count: f.limit_period === 'none' ? null : f.limit_count,
  };
}

function openAdd() {
  Object.assign(addForm, blankForm());
  editingId.value = null;
  showAdd.value = true;
  clearMessages();
}

function cancelAdd() {
  showAdd.value = false;
}

async function submitAdd() {
  if (!addForm.name.trim()) {
    error.value = 'Name is required';
    return;
  }
  clearMessages();
  saving.value = true;
  try {
    await api.createLeaveType(toPayload(addForm));
    showAdd.value = false;
    ok.value = 'Leave type created.';
    await load();
  } catch (e: any) {
    error.value = e.message;
  } finally {
    saving.value = false;
  }
}

function startEdit(t: LeaveType) {
  editingId.value = t.id;
  showAdd.value = false;
  Object.assign(editForm, {
    name: t.name,
    color: t.color || '#14b8a6',
    deducts_allowance: t.deducts_allowance,
    auto_approve: t.auto_approve,
    half_day: t.half_day,
    single_day: t.single_day,
    limit_period: (t.limit_period ?? 'none') as Period,
    limit_count: t.limit_count ?? 1,
  } as FormState);
  clearMessages();
}

function cancelEdit() {
  editingId.value = null;
}

async function submitEdit(id: number) {
  if (!editForm.name.trim()) {
    error.value = 'Name is required';
    return;
  }
  clearMessages();
  saving.value = true;
  try {
    await api.updateLeaveType(id, toPayload(editForm));
    editingId.value = null;
    ok.value = 'Leave type updated.';
    await load();
  } catch (e: any) {
    error.value = e.message;
  } finally {
    saving.value = false;
  }
}

async function remove(t: LeaveType) {
  if (!confirm(`Delete leave type "${t.name}"? This cannot be undone.`)) return;
  clearMessages();
  try {
    await api.deleteLeaveType(t.id);
    ok.value = 'Leave type deleted.';
    await load();
  } catch (e: any) {
    error.value = e.message;
  }
}

onActivated(load);
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">Configuration</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Leave types</h1>
    </header>

    <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400">
      {{ error }}
    </div>
    <div v-if="ok" class="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400">
      {{ ok }}
    </div>

    <div class="card flex items-center justify-between gap-4">
      <h3 class="text-lg font-bold text-slate-900 dark:text-white">Defined types</h3>
      <button class="btn btn-primary sm" @click="showAdd ? cancelAdd() : openAdd()">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-if="!showAdd"><path d="M12 5v14M5 12h14"/></svg>
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-else><path d="M18 6 6 18M6 6l12 12"/></svg>
        {{ showAdd ? 'Cancel' : 'Add leave type' }}
      </button>
    </div>

    <!-- Add Form -->
    <transition name="pop">
      <div v-if="showAdd" class="card space-y-6 bg-brand-50/30 dark:bg-brand-900/5 border-brand-100 dark:border-brand-900/30">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">New leave type</h3>
        <form class="space-y-6" @submit.prevent="submitAdd">
          <div class="grid sm:grid-cols-2 gap-6">
            <div class="space-y-1.5">
              <label class="label">Name</label>
              <input v-model="addForm.name" class="input" type="text" placeholder="e.g. Holiday" required />
            </div>
            <div class="space-y-1.5">
              <label class="label">Color</label>
              <div class="flex items-center gap-3">
                <input v-model="addForm.color" class="w-12 h-10 rounded-lg cursor-pointer bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1" type="color" />
                <code class="text-xs font-mono text-slate-400 uppercase tracking-widest">{{ addForm.color }}</code>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-6">
            <label v-for="chk in [
              { key: 'deducts_allowance', label: 'Deducts allowance' },
              { key: 'auto_approve', label: 'Auto-approve' },
              { key: 'half_day', label: 'Allow half-days' },
              { key: 'single_day', label: 'Single day only' }
            ]" :key="chk.key" class="flex items-center gap-2 cursor-pointer group">
              <input v-model="(addForm as any)[chk.key]" type="checkbox" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{{ chk.label }}</span>
            </label>
          </div>

          <div class="grid sm:grid-cols-2 gap-6 items-end">
            <div class="space-y-1.5">
              <label class="label">Limit period</label>
              <select v-model="addForm.limit_period" class="input">
                <option value="none">No limit</option>
                <option value="month">Per month</option>
                <option value="year">Per year</option>
              </select>
            </div>
            <div v-if="addForm.limit_period !== 'none'" class="space-y-1.5">
              <label class="label">Max count</label>
              <input v-model.number="addForm.limit_count" class="input" type="number" min="1" />
            </div>
          </div>

          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? 'Creating…' : 'Create Leave Type' }}</button>
            <button class="btn btn-ghost" type="button" @click="cancelAdd">Cancel</button>
          </div>
        </form>
      </div>
    </transition>

    <div v-if="loading" class="p-12 text-center text-slate-400 animate-pulse font-medium italic">Loading leave types…</div>
    
    <div v-else class="space-y-4">
      <div v-for="t in types" :key="t.id" class="space-y-4">
        <div class="card !p-4 group hover:border-brand-300 dark:hover:border-brand-800 transition-colors">
          <div class="flex items-center gap-4">
            <div class="w-1 h-10 rounded-full" :style="{ background: t.color }"></div>
            <div class="flex-grow">
              <div class="flex items-center gap-2">
                <h4 class="font-bold text-slate-900 dark:text-white">{{ t.name }}</h4>
                <div class="flex flex-wrap gap-1">
                  <span v-if="t.deducts_allowance" class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.6rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-tighter">Deducts allowance</span>
                  <span v-if="t.auto_approve" class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.6rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-tighter">Auto-approve</span>
                  <span v-if="t.half_day" class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.6rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-tighter">Half-day</span>
                  <span v-if="t.single_day" class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.6rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-tighter">Single day</span>
                  <span v-if="t.limit_period" class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.6rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-tighter">Max {{ t.limit_count }}/{{ t.limit_period }}</span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button class="btn btn-ghost sm !py-1.5 !px-3" @click="startEdit(t)">Edit</button>
              <button class="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 transition-all" @click="remove(t)" title="Delete Type">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Inline Editor -->
        <transition name="pop">
          <div v-if="editingId === t.id" class="card !p-6 bg-slate-50/50 dark:bg-slate-900/50 border-brand-200 dark:border-brand-800">
            <form class="space-y-6" @submit.prevent="submitEdit(t.id)">
              <div class="grid sm:grid-cols-2 gap-6">
                <div class="space-y-1.5">
                  <label class="label">Name</label>
                  <input v-model="editForm.name" class="input" type="text" placeholder="e.g. Holiday" required />
                </div>
                <div class="space-y-1.5">
                  <label class="label">Color</label>
                  <div class="flex items-center gap-3">
                    <input v-model="editForm.color" class="w-12 h-10 rounded-lg cursor-pointer bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1" type="color" />
                    <code class="text-xs font-mono text-slate-400 uppercase tracking-widest">{{ editForm.color }}</code>
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap gap-6">
                <label v-for="chk in [
                  { key: 'deducts_allowance', label: 'Deducts allowance' },
                  { key: 'auto_approve', label: 'Auto-approve' },
                  { key: 'half_day', label: 'Allow half-days' },
                  { key: 'single_day', label: 'Single day only' }
                ]" :key="chk.key" class="flex items-center gap-2 cursor-pointer group">
                  <input v-model="(editForm as any)[chk.key]" type="checkbox" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
                  <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{{ chk.label }}</span>
                </label>
              </div>

              <div class="grid sm:grid-cols-2 gap-6 items-end">
                <div class="space-y-1.5">
                  <label class="label">Limit period</label>
                  <select v-model="editForm.limit_period" class="input">
                    <option value="none">No limit</option>
                    <option value="month">Per month</option>
                    <option value="year">Per year</option>
                  </select>
                </div>
                <div v-if="editForm.limit_period !== 'none'" class="space-y-1.5">
                  <label class="label">Max count</label>
                  <input v-model.number="editForm.limit_count" class="input" type="number" min="1" />
                </div>
              </div>

              <div class="flex gap-2">
                <button class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save Changes' }}</button>
                <button class="btn btn-ghost" type="button" @click="cancelEdit">Cancel</button>
              </div>
            </form>
          </div>
        </transition>
      </div>
    </div>
  </div>
</template>
