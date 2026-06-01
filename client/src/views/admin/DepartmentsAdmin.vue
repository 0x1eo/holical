<script setup lang="ts">
import { onActivated, reactive, ref } from 'vue';
import { api, type Department, type UserListItem } from '../../api';

const departments = ref<Department[]>([]);
const users = ref<UserListItem[]>([]);
const loading = ref(false);
const error = ref('');
const notice = ref('');

const showAdd = ref(false);
const addForm = reactive({
  name: '',
  allowance: 22,
  boss_id: null as number | null,
  include_public_holidays: true,
  is_accrued_allowance: false,
});

const editingId = ref<number | null>(null);
const editForm = reactive({
  name: '',
  allowance: 22,
  boss_id: null as number | null,
  include_public_holidays: true,
  is_accrued_allowance: false,
});
const editSupervisors = ref<number[]>([]);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [d, u] = await Promise.all([api.departments(), api.users()]);
    departments.value = d.departments;
    users.value = u.users;
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function resetAdd() {
  addForm.name = '';
  addForm.allowance = 22;
  addForm.boss_id = null;
  addForm.include_public_holidays = true;
  addForm.is_accrued_allowance = false;
}

function toggleAdd() {
  showAdd.value = !showAdd.value;
  if (showAdd.value) {
    editingId.value = null;
    resetAdd();
  }
}

async function create() {
  error.value = '';
  notice.value = '';
  try {
    await api.createDepartment({
      name: addForm.name,
      allowance: addForm.allowance,
      boss_id: addForm.boss_id ?? undefined,
      include_public_holidays: addForm.include_public_holidays,
      is_accrued_allowance: addForm.is_accrued_allowance,
    });
    showAdd.value = false;
    resetAdd();
    notice.value = 'Department created.';
    await load();
  } catch (e: any) {
    error.value = e.message;
  }
}

function startEdit(d: Department) {
  showAdd.value = false;
  editingId.value = d.id;
  editForm.name = d.name;
  editForm.allowance = Number(d.allowance);
  editForm.boss_id = d.boss_id;
  editForm.include_public_holidays = d.include_public_holidays;
  editForm.is_accrued_allowance = d.is_accrued_allowance;
  editSupervisors.value = [...d.supervisor_ids];
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit() {
  if (editingId.value == null) return;
  error.value = '';
  notice.value = '';
  try {
    await api.updateDepartment(editingId.value, {
      name: editForm.name,
      allowance: editForm.allowance,
      boss_id: editForm.boss_id ?? undefined,
      include_public_holidays: editForm.include_public_holidays,
      is_accrued_allowance: editForm.is_accrued_allowance,
    });
    notice.value = 'Department updated.';
    await load();
  } catch (e: any) {
    error.value = e.message;
  }
}

function toggleSupervisor(id: number) {
  const i = editSupervisors.value.indexOf(id);
  if (i === -1) editSupervisors.value.push(id);
  else editSupervisors.value.splice(i, 1);
}

async function saveSupervisors() {
  if (editingId.value == null) return;
  error.value = '';
  notice.value = '';
  try {
    await api.setSupervisors(editingId.value, editSupervisors.value);
    notice.value = 'Supervisors saved.';
    await load();
  } catch (e: any) {
    error.value = e.message;
  }
}

async function remove(d: Department) {
  if (!confirm(`Delete department "${d.name}"?`)) return;
  error.value = '';
  notice.value = '';
  try {
    await api.deleteDepartment(d.id);
    if (editingId.value === d.id) editingId.value = null;
    notice.value = 'Department deleted.';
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
      <p class="kicker">Structure</p>
      <h1>Departments</h1>
    </header>

    <div v-if="error" class="alert alert--error">{{ error }}</div>
    <div v-if="notice" class="alert alert--ok">{{ notice }}</div>

    <div class="card toolbar">
      <p class="muted" v-if="loading">Loading…</p>
      <p class="muted" v-else>{{ departments.length }} department(s)</p>
      <button class="btn" @click="toggleAdd">{{ showAdd ? 'Cancel' : '+ Add department' }}</button>
    </div>

    <div v-if="showAdd" class="card">
      <h3>New department</h3>
      <form @submit.prevent="create">
        <div class="grid">
          <div class="field">
            <label>Name</label>
            <input class="input" v-model="addForm.name" required />
          </div>
          <div class="field">
            <label>Allowance</label>
            <input class="input" type="number" step="0.5" v-model.number="addForm.allowance" />
          </div>
          <div class="field">
            <label>Manager (boss)</label>
            <select class="input" v-model="addForm.boss_id">
              <option :value="null">No manager</option>
              <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
            </select>
          </div>
        </div>
        <div class="checks">
          <label class="check">
            <input type="checkbox" v-model="addForm.include_public_holidays" />
            Include public holidays
          </label>
          <label class="check">
            <input type="checkbox" v-model="addForm.is_accrued_allowance" />
            Accrued allowance
          </label>
        </div>
        <div class="actions">
          <button class="btn" type="submit">Create</button>
          <button class="btn btn--ghost" type="button" @click="toggleAdd">Cancel</button>
        </div>
      </form>
    </div>

    <div class="card">
      <h3>All departments</h3>
      <p v-if="!loading && !departments.length" class="muted">No departments yet.</p>
      <table v-else class="tbl">
        <thead>
          <tr>
            <th>Name</th>
            <th>Allowance</th>
            <th>Manager</th>
            <th>Members</th>
            <th>Supervisors</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in departments" :key="d.id">
            <td><strong>{{ d.name }}</strong></td>
            <td>{{ d.allowance }}</td>
            <td>{{ d.boss_name || '–' }}</td>
            <td><span class="tag">{{ d.user_count }}</span></td>
            <td><span class="tag">{{ d.supervisor_ids.length }}</span></td>
            <td class="row-actions">
              <button class="btn btn--ghost sm" @click="startEdit(d)">Edit</button>
              <button class="del" title="Delete" @click="remove(d)">×</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="editingId != null" class="card">
      <h3>Edit department</h3>
      <form @submit.prevent="saveEdit">
        <div class="grid">
          <div class="field">
            <label>Name</label>
            <input class="input" v-model="editForm.name" required />
          </div>
          <div class="field">
            <label>Allowance</label>
            <input class="input" type="number" step="0.5" v-model.number="editForm.allowance" />
          </div>
          <div class="field">
            <label>Manager (boss)</label>
            <select class="input" v-model="editForm.boss_id">
              <option :value="null">No manager</option>
              <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
            </select>
          </div>
        </div>
        <div class="checks">
          <label class="check">
            <input type="checkbox" v-model="editForm.include_public_holidays" />
            Include public holidays
          </label>
          <label class="check">
            <input type="checkbox" v-model="editForm.is_accrued_allowance" />
            Accrued allowance
          </label>
        </div>
        <div class="actions">
          <button class="btn" type="submit">Save changes</button>
          <button class="btn btn--ghost" type="button" @click="cancelEdit">Close</button>
        </div>
      </form>

      <div class="supervisors">
        <h3>Supervisors</h3>
        <p class="muted" v-if="!users.length">No users available.</p>
        <div class="sup-grid">
          <label v-for="u in users" :key="u.id" class="check">
            <input
              type="checkbox"
              :checked="editSupervisors.includes(u.id)"
              @change="toggleSupervisor(u.id)"
            />
            {{ u.name }}
          </label>
        </div>
        <div class="actions">
          <button class="btn" type="button" @click="saveSupervisors">Save supervisors</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kicker { text-transform: uppercase; letter-spacing: .2em; font-size: .72rem; font-weight: 700; color: var(--accent-ink); margin: 0 0 .4rem; }
.head h1 { font-size: clamp(2rem, 4vw, 2.6rem); margin-bottom: 1.5rem; }
.card { padding: 1.5rem; margin-bottom: 1.25rem; }
.card h3 { font-size: 1.2rem; margin-bottom: 1rem; color: var(--ink); }
.toolbar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.toolbar p { margin: 0; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
.checks { display: flex; flex-wrap: wrap; gap: 1.25rem; margin-bottom: 1rem; }
.check { display: flex; align-items: center; gap: .5rem; color: var(--ink-soft); font-size: .92rem; cursor: pointer; }
.actions { display: flex; gap: .75rem; flex-wrap: wrap; }
.tbl { width: 100%; border-collapse: collapse; }
.tbl th { text-align: left; font-size: .72rem; text-transform: uppercase; letter-spacing: .08em; color: var(--ink-mute); padding: .5rem .6rem; border-bottom: 1px solid var(--border); }
.tbl td { padding: .7rem .6rem; border-bottom: 1px solid var(--border); color: var(--ink-soft); }
.tbl tr:last-child td { border-bottom: none; }
.tbl td strong { color: var(--ink); }
.row-actions { display: flex; gap: .6rem; align-items: center; justify-content: flex-end; }
.del { width: 30px; height: 30px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); cursor: pointer; font-size: 1.2rem; color: var(--ink-mute); line-height: 1; }
.del:hover { border-color: #d9483b; color: #d9483b; }
.supervisors { margin-top: 1.5rem; padding-top: 1.25rem; border-top: 1px solid var(--border); }
.sup-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: .6rem 1.25rem; margin-bottom: 1rem; }
</style>
