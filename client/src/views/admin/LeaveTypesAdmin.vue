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
    color: '#2563eb',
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
    color: t.color || '#2563eb',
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
  <div class="rise">
    <header class="head">
      <p class="kicker">Configuration</p>
      <h1>Leave types</h1>
    </header>

    <div v-if="error" class="alert alert--error">{{ error }}</div>
    <div v-if="ok" class="alert alert--ok">{{ ok }}</div>

    <div class="card">
      <div class="bar">
        <h3>Defined types</h3>
        <button class="btn" @click="showAdd ? cancelAdd() : openAdd()">
          {{ showAdd ? 'Cancel' : '+ Add leave type' }}
        </button>
      </div>

      <p v-if="loading" class="muted">Loading…</p>
      <p v-else-if="!types.length" class="muted">No leave types defined yet.</p>

      <ul v-else class="rows">
        <template v-for="t in types" :key="t.id">
          <li class="row">
            <span class="dot" :style="{ background: t.color }"></span>
            <span class="name">{{ t.name }}</span>
            <span class="tags">
              <span v-if="t.deducts_allowance" class="tag">Deducts allowance</span>
              <span v-if="t.auto_approve" class="tag">Auto-approve</span>
              <span v-if="t.half_day" class="tag">Half-day</span>
              <span v-if="t.single_day" class="tag">Single day</span>
              <span v-if="t.limit_period" class="tag">Max {{ t.limit_count }}/{{ t.limit_period }}</span>
            </span>
            <span class="row-actions">
              <button class="btn btn--ghost sm" @click="startEdit(t)">Edit</button>
              <button class="btn btn--ghost sm danger" @click="remove(t)">Delete</button>
            </span>
          </li>

          <li v-if="editingId === t.id" class="editor">
            <form class="form" @submit.prevent="submitEdit(t.id)">
              <div class="field grow">
                <label>Name</label>
                <input v-model="editForm.name" class="input" type="text" placeholder="e.g. Holiday" />
              </div>
              <div class="field">
                <label>Color</label>
                <input v-model="editForm.color" class="input color" type="color" />
              </div>

              <div class="checks">
                <label class="check"><input v-model="editForm.deducts_allowance" type="checkbox" /> Deducts allowance</label>
                <label class="check"><input v-model="editForm.auto_approve" type="checkbox" /> Auto-approve</label>
                <label class="check"><input v-model="editForm.half_day" type="checkbox" /> Half-day</label>
                <label class="check"><input v-model="editForm.single_day" type="checkbox" /> Single day</label>
              </div>

              <div class="field">
                <label>Limit period</label>
                <select v-model="editForm.limit_period" class="input">
                  <option value="none">No limit</option>
                  <option value="month">Per month</option>
                  <option value="year">Per year</option>
                </select>
              </div>
              <div v-if="editForm.limit_period !== 'none'" class="field">
                <label>Max count</label>
                <input v-model.number="editForm.limit_count" class="input" type="number" min="1" />
              </div>

              <div class="form-actions">
                <button class="btn" type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save changes' }}</button>
                <button class="btn btn--ghost" type="button" @click="cancelEdit">Cancel</button>
              </div>
            </form>
          </li>
        </template>
      </ul>
    </div>

    <div v-if="showAdd" class="card">
      <h3>New leave type</h3>
      <form class="form" @submit.prevent="submitAdd">
        <div class="field grow">
          <label>Name</label>
          <input v-model="addForm.name" class="input" type="text" placeholder="e.g. Holiday" />
        </div>
        <div class="field">
          <label>Color</label>
          <input v-model="addForm.color" class="input color" type="color" />
        </div>

        <div class="checks">
          <label class="check"><input v-model="addForm.deducts_allowance" type="checkbox" /> Deducts allowance</label>
          <label class="check"><input v-model="addForm.auto_approve" type="checkbox" /> Auto-approve</label>
          <label class="check"><input v-model="addForm.half_day" type="checkbox" /> Half-day</label>
          <label class="check"><input v-model="addForm.single_day" type="checkbox" /> Single day</label>
        </div>

        <div class="field">
          <label>Limit period</label>
          <select v-model="addForm.limit_period" class="input">
            <option value="none">No limit</option>
            <option value="month">Per month</option>
            <option value="year">Per year</option>
          </select>
        </div>
        <div v-if="addForm.limit_period !== 'none'" class="field">
          <label>Max count</label>
          <input v-model.number="addForm.limit_count" class="input" type="number" min="1" />
        </div>

        <div class="form-actions">
          <button class="btn" type="submit" :disabled="saving">{{ saving ? 'Creating…' : 'Create leave type' }}</button>
          <button class="btn btn--ghost" type="button" @click="cancelAdd">Cancel</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.kicker { text-transform: uppercase; letter-spacing: .2em; font-size: .72rem; font-weight: 700; color: var(--accent-ink); margin: 0 0 .4rem; }
.head h1 { font-size: clamp(2rem, 4vw, 2.6rem); margin-bottom: 1.5rem; }
.card { padding: 1.5rem; margin-bottom: 1.25rem; }
.card h3 { font-size: 1.2rem; margin: 0 0 1rem; color: var(--ink); }

.bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
.bar h3 { margin: 0; }

.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: .75rem; padding: .85rem 0; border-bottom: 1px solid var(--border); }
.row:last-child { border-bottom: none; }
.name { font-weight: 600; color: var(--ink); }
.tags { display: flex; flex-wrap: wrap; gap: .4rem; flex: 1; }
.row-actions { display: flex; gap: .5rem; flex-shrink: 0; }


.editor { padding: 1rem; margin: 0 0 .5rem; background: var(--surface-2); border-radius: 12px; border: 1px solid var(--border); }

.form { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-end; }
.field { display: flex; flex-direction: column; gap: .35rem; }
.field label { font-size: .8rem; font-weight: 600; color: var(--ink-soft); }
.field.grow { flex: 1; min-width: 200px; }
.input.color { padding: .2rem; height: 42px; width: 60px; cursor: pointer; }

.checks { display: flex; flex-wrap: wrap; gap: .9rem; align-items: center; flex-basis: 100%; }
.check { display: flex; align-items: center; gap: .4rem; font-size: .9rem; color: var(--ink); cursor: pointer; }

.form-actions { display: flex; gap: .6rem; flex-basis: 100%; margin-top: .25rem; }
</style>
