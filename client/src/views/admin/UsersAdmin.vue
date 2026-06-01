<script setup lang="ts">
import { ref, computed, onActivated } from 'vue';
import { api, type UserListItem, type Department } from '../../api';

const users = ref<UserListItem[]>([]);
const departments = ref<Department[]>([]);
const loading = ref(false);
const error = ref('');
const success = ref('');

const currentYear = new Date().getFullYear();

// add form
const showAdd = ref(false);
const addForm = ref({
  email: '',
  name: '',
  password: '',
  department_id: '' as string,
  allowance: '' as string,
  is_admin: false,
  auto_approve: false,
});

// edit state
const editingId = ref<number | null>(null);
const editForm = ref({
  name: '',
  email: '',
  department_id: '' as string,
  allowance: '' as string,
  is_admin: false,
  auto_approve: false,
  activated: false,
});

// allowance adjustment per-edit
const adjustYear = ref<number>(currentYear);
const adjustValue = ref<string>('');

const deptName = (id: number | null): string => {
  if (id == null) return '–';
  const d = departments.value.find((x) => x.id === id);
  return d ? d.name : '–';
};

function clearMessages() {
  error.value = '';
  success.value = '';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [u, d] = await Promise.all([api.users(), api.departments()]);
    users.value = u.users;
    departments.value = d.departments;
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

onActivated(load);

function resetAddForm() {
  addForm.value = {
    email: '',
    name: '',
    password: '',
    department_id: '',
    allowance: '',
    is_admin: false,
    auto_approve: false,
  };
}

async function createUser() {
  clearMessages();
  try {
    await api.createUser({
      email: addForm.value.email,
      name: addForm.value.name,
      password: addForm.value.password || undefined,
      is_admin: addForm.value.is_admin,
      auto_approve: addForm.value.auto_approve,
      allowance: addForm.value.allowance === '' ? undefined : Number(addForm.value.allowance),
      department_id: addForm.value.department_id === '' ? undefined : Number(addForm.value.department_id),
    });
    await load();
    resetAddForm();
    showAdd.value = false;
    success.value = 'User created.';
  } catch (e: any) {
    error.value = e.message;
  }
}

function startEdit(u: UserListItem) {
  clearMessages();
  editingId.value = u.id;
  editForm.value = {
    name: u.name,
    email: u.email,
    department_id: u.department_id == null ? '' : String(u.department_id),
    allowance: u.allowance == null ? '' : String(u.allowance),
    is_admin: u.is_admin,
    auto_approve: u.auto_approve,
    activated: u.activated,
  };
  adjustYear.value = currentYear;
  adjustValue.value = '';
}

function cancelEdit() {
  editingId.value = null;
}

async function saveEdit(id: number) {
  clearMessages();
  try {
    await api.updateUser(id, {
      name: editForm.value.name,
      email: editForm.value.email,
      department_id: editForm.value.department_id === '' ? null : Number(editForm.value.department_id),
      allowance: editForm.value.allowance === '' ? null : Number(editForm.value.allowance),
      is_admin: editForm.value.is_admin,
      auto_approve: editForm.value.auto_approve,
      activated: editForm.value.activated,
    });
    await load();
    editingId.value = null;
    success.value = 'User updated.';
  } catch (e: any) {
    error.value = e.message;
  }
}

async function applyAdjustment(id: number) {
  clearMessages();
  try {
    await api.setAllowanceAdjustment(id, Number(adjustYear.value), Number(adjustValue.value || 0));
    success.value = `Allowance adjustment applied for ${adjustYear.value}.`;
  } catch (e: any) {
    error.value = e.message;
  }
}

async function removeUser(u: UserListItem) {
  if (!confirm(`Delete user "${u.name}"? This cannot be undone.`)) return;
  clearMessages();
  try {
    await api.deleteUser(u.id);
    await load();
    success.value = 'User deleted.';
  } catch (e: any) {
    error.value = e.message;
  }
}

const userCount = computed(() => users.value.length);
</script>

<template>
  <div class="rise">
    <header class="head">
      <p class="kicker">People</p>
      <h1>Users</h1>
    </header>

    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <p v-if="success" class="alert alert--ok">{{ success }}</p>

    <div class="toolbar">
      <span class="muted">{{ userCount }} user{{ userCount === 1 ? '' : 's' }}</span>
      <button class="btn" @click="showAdd = !showAdd">
        {{ showAdd ? 'Close' : 'Add user' }}
      </button>
    </div>

    <section v-if="showAdd" class="card">
      <h2 class="card-title">New user</h2>
      <form class="form-grid" @submit.prevent="createUser">
        <div class="field">
          <label>Email</label>
          <input class="input" type="email" required v-model="addForm.email" placeholder="person@example.com" />
        </div>
        <div class="field">
          <label>Name</label>
          <input class="input" type="text" required v-model="addForm.name" placeholder="Full name" />
        </div>
        <div class="field">
          <label>Password (optional)</label>
          <input class="input" type="password" v-model="addForm.password" placeholder="Leave blank to auto-set" />
        </div>
        <div class="field">
          <label>Department</label>
          <select class="input" v-model="addForm.department_id">
            <option value="">No department</option>
            <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          </select>
        </div>
        <div class="field">
          <label>Allowance (optional)</label>
          <input class="input" type="number" step="0.5" v-model="addForm.allowance" placeholder="Default" />
        </div>
        <div class="field checks">
          <label class="check"><input type="checkbox" v-model="addForm.is_admin" /> Admin</label>
          <label class="check"><input type="checkbox" v-model="addForm.auto_approve" /> Auto-approve</label>
        </div>
        <div class="form-actions">
          <button class="btn" type="submit">Create user</button>
          <button class="btn btn--ghost" type="button" @click="showAdd = false">Cancel</button>
        </div>
      </form>
    </section>

    <section class="card">
      <p v-if="loading" class="muted">Loading…</p>
      <p v-else-if="!users.length" class="muted">No users found.</p>
      <table v-else class="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Department</th>
            <th>Status</th>
            <th class="actions-col">Actions</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="u in users" :key="u.id">
            <tr>
              <td>
                <span class="uname">{{ u.name }}</span>
                <span v-if="u.is_admin" class="tag">Admin</span>
                <span v-if="u.auto_approve" class="tag">Auto-approve</span>
              </td>
              <td>{{ u.email }}</td>
              <td>{{ u.department_name || deptName(u.department_id) }}</td>
              <td>
                <span class="dot" :class="u.activated ? 'dot--on' : 'dot--off'"></span>
                {{ u.activated ? 'Active' : 'Inactive' }}
              </td>
              <td class="actions-col">
                <button class="btn btn--ghost sm" @click="editingId === u.id ? cancelEdit() : startEdit(u)">
                  {{ editingId === u.id ? 'Close' : 'Edit' }}
                </button>
                <button class="btn btn--ghost sm danger" @click="removeUser(u)">Delete</button>
              </td>
            </tr>
            <tr v-if="editingId === u.id" class="edit-row">
              <td colspan="5">
                <div class="edit-panel">
                  <div class="form-grid">
                    <div class="field">
                      <label>Name</label>
                      <input class="input" type="text" v-model="editForm.name" />
                    </div>
                    <div class="field">
                      <label>Email</label>
                      <input class="input" type="email" v-model="editForm.email" />
                    </div>
                    <div class="field">
                      <label>Department</label>
                      <select class="input" v-model="editForm.department_id">
                        <option value="">No department</option>
                        <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
                      </select>
                    </div>
                    <div class="field">
                      <label>Allowance</label>
                      <input class="input" type="number" step="0.5" v-model="editForm.allowance" />
                    </div>
                    <div class="field checks">
                      <label class="check"><input type="checkbox" v-model="editForm.is_admin" /> Admin</label>
                      <label class="check"><input type="checkbox" v-model="editForm.auto_approve" /> Auto-approve</label>
                      <label class="check"><input type="checkbox" v-model="editForm.activated" /> Activated</label>
                    </div>
                  </div>
                  <div class="form-actions">
                    <button class="btn" @click="saveEdit(u.id)">Save</button>
                    <button class="btn btn--ghost" @click="cancelEdit">Cancel</button>
                  </div>

                  <div class="adjust">
                    <p class="adjust-title">Adjust allowance</p>
                    <div class="adjust-row">
                      <div class="field">
                        <label>Year</label>
                        <input class="input" type="number" v-model.number="adjustYear" />
                      </div>
                      <div class="field">
                        <label>Adjustment</label>
                        <input class="input" type="number" step="0.5" v-model="adjustValue" placeholder="e.g. 1 or -1" />
                      </div>
                      <div class="field adjust-action">
                        <button class="btn btn--ghost" @click="applyAdjustment(u.id)">Apply</button>
                      </div>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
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

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.card-title {
  font-size: 1.1rem;
  margin: 0 0 1rem;
  color: var(--ink);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
}

.field.checks {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;
  align-self: end;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: .4rem;
  color: var(--ink-soft);
  font-size: .9rem;
  cursor: pointer;
}

.form-actions {
  grid-column: 1 / -1;
  display: flex;
  gap: .75rem;
  margin-top: .5rem;
}

.table {
  width: 100%;
  border-collapse: collapse;
}
.table th,
.table td {
  text-align: left;
  padding: .7rem .75rem;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
}
.table th {
  font-size: .72rem;
  text-transform: uppercase;
  letter-spacing: .12em;
  color: var(--ink-mute);
  font-weight: 700;
}
.table tbody tr:hover {
  background: var(--surface-2);
}

.uname {
  color: var(--ink);
  font-weight: 600;
  margin-right: .5rem;
}
.tag {
  margin-left: .35rem;
}

.dot {
  display: inline-block;
  width: .55rem;
  height: .55rem;
  border-radius: 50%;
  margin-right: .4rem;
  vertical-align: middle;
}
.dot--on { background: var(--accent); }
.dot--off { background: var(--ink-mute); }

.actions-col {
  white-space: nowrap;
}
.actions-col .btn {
  margin-left: .4rem;
}

.edit-row td {
  background: var(--surface-2);
}
.edit-panel {
  padding: .5rem 0;
}

.adjust {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border);
}
.adjust-title {
  font-size: .8rem;
  text-transform: uppercase;
  letter-spacing: .12em;
  color: var(--ink-mute);
  font-weight: 700;
  margin: 0 0 .6rem;
}
.adjust-row {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 1rem;
}
.adjust-row .field {
  min-width: 140px;
}
.adjust-action {
  align-self: end;
}
</style>
