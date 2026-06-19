<script setup lang="ts">
import { ref, computed, onActivated } from 'vue';
import { api, type UserListItem, type Department } from '../../api';

const users = ref<UserListItem[]>([]);
const departments = ref<Department[]>([]);
const deptFilter = ref('');
const loading = ref(false);
const error = ref('');
const success = ref('');

const currentYear = new Date().getFullYear();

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

const adjustYear = ref<number>(currentYear);
const adjustValue = ref<string>('');

const deptName = (id: number | null): string => {
  if (id == null) return '-';
  const d = departments.value.find((x) => x.id === id);
  return d ? d.name : '-';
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

const filteredUsers = computed(() => {
  if (deptFilter.value === '') return users.value;
  if (deptFilter.value === 'none') return users.value.filter((u) => u.department_id == null);
  const id = Number(deptFilter.value);
  return users.value.filter((u) => u.department_id === id);
});
const userCount = computed(() => filteredUsers.value.length);
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="eyebrow mb-1">People</p>
      <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">Users</h1>
      <p class="text-slate-500 dark:text-slate-400 mt-1">Manage team members, departments and leave allowances.</p>
    </header>

    <div v-if="error" class="notice notice-error">
      {{ error }}
    </div>
    <div v-if="success" class="notice notice-success">
      {{ success }}
    </div>

    <div class="card flex items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <span v-if="loading" class="flex items-center gap-2 text-sm text-slate-400 dark:text-slate-500">
          <span class="inline-block w-4 h-4 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin"></span>
          Loading users...
        </span>
        <span v-else class="badge badge-neutral">
          {{ userCount }} {{ deptFilter ? 'shown' : 'total' }}
        </span>
        <select v-if="departments.length" v-model="deptFilter" aria-label="Filter by department" class="input !py-1.5 !px-3 !w-44 !text-xs font-bold">
          <option value="">All departments</option>
          <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
          <option value="none">No department</option>
        </select>
      </div>
      <button class="btn btn-primary btn-sm" @click="showAdd = !showAdd">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-if="!showAdd"><path d="M12 5v14M5 12h14"/></svg>
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-else><path d="M18 6 6 18M6 6l12 12"/></svg>
        {{ showAdd ? 'Cancel' : 'Add user' }}
      </button>
    </div>

    <transition name="pop">
      <div v-if="showAdd" class="card space-y-6 bg-brand-50/30 dark:bg-brand-900/5 border-brand-100 dark:border-brand-900/30 shadow-soft">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-brand-100 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>
          </div>
          <div>
            <h3 class="text-lg font-bold text-slate-900 dark:text-white leading-tight">New user</h3>
            <p class="text-sm text-slate-500 dark:text-slate-400">Add a team member and set their access.</p>
          </div>
        </div>
        <form class="space-y-6" @submit.prevent="createUser">
          <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div class="space-y-1.5">
              <label class="label">Email address</label>
              <input class="input" type="email" required v-model="addForm.email" placeholder="person@example.com" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Full name</label>
              <input class="input" type="text" required v-model="addForm.name" placeholder="John Doe" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Initial password</label>
              <input class="input" type="password" v-model="addForm.password" placeholder="Leave blank to auto-set" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Department</label>
              <select class="input" v-model="addForm.department_id">
                <option value="">No department</option>
                <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="label">Annual allowance (optional)</label>
              <input class="input" type="number" step="0.5" v-model="addForm.allowance" placeholder="Company default" />
            </div>
          </div>
          <div class="flex flex-wrap gap-6">
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.is_admin" class="w-4 h-4 rounded-md border-slate-300 dark:border-slate-600 text-brand-600 focus-visible:ring-2 focus-visible:ring-brand-500/40" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Administrator</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.auto_approve" class="w-4 h-4 rounded-md border-slate-300 dark:border-slate-600 text-brand-600 focus-visible:ring-2 focus-visible:ring-brand-500/40" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Auto-approve requests</span>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit">Create user</button>
            <button class="btn btn-ghost" type="button" @click="showAdd = false">Cancel</button>
          </div>
        </form>
      </div>
    </transition>

    <div class="card !p-0 overflow-hidden shadow-soft">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">User</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Department</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Status</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <template v-for="u in filteredUsers" :key="u.id">
              <tr class="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                <td class="px-6 py-4">
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center font-bold text-brand-700 dark:text-brand-300 text-sm shrink-0">
                      {{ u.name.charAt(0) }}
                    </div>
                    <div>
                      <div class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        {{ u.name }}
                        <span v-if="u.is_admin" class="badge badge-accent">Admin</span>
                      </div>
                      <div class="text-[0.7rem] text-slate-400 dark:text-slate-500 font-mono">{{ u.email }}</div>
                    </div>
                  </div>
                </td>
                <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                  {{ u.department_name || deptName(u.department_id) }}
                </td>
                <td class="px-6 py-4">
                  <span class="badge gap-1.5" :class="u.activated ? 'badge-success' : 'badge-neutral'">
                    <span class="w-1.5 h-1.5 rounded-full" :class="u.activated ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'"></span>
                    {{ u.activated ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="px-6 py-4 text-right">
                  <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button class="btn btn-ghost btn-sm" @click="editingId === u.id ? cancelEdit() : startEdit(u)">
                      {{ editingId === u.id ? 'Close' : 'Edit' }}
                    </button>
                    <button class="w-8 h-8 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:border-red-900/40 dark:hover:bg-red-900/20 focus-visible:ring-2 focus-visible:ring-red-500/30 transition-all" @click="removeUser(u)" aria-label="Delete user" title="Delete User">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>
                    </button>
                  </div>
                </td>
              </tr>

              <transition name="pop">
                <tr v-if="editingId === u.id" class="bg-slate-50/50 dark:bg-slate-900/50">
                  <td colspan="4" class="px-6 py-8">
                    <div class="space-y-8">
                      <form class="space-y-6" @submit.prevent="saveEdit(u.id)">
                        <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
                          <div class="space-y-1.5">
                            <label class="label">Full name</label>
                            <input class="input" type="text" v-model="editForm.name" />
                          </div>
                          <div class="space-y-1.5">
                            <label class="label">Email address</label>
                            <input class="input" type="email" v-model="editForm.email" />
                          </div>
                          <div class="space-y-1.5">
                            <label class="label">Department</label>
                            <select class="input" v-model="editForm.department_id">
                              <option value="">No department</option>
                              <option v-for="d in departments" :key="d.id" :value="String(d.id)">{{ d.name }}</option>
                            </select>
                          </div>
                          <div class="space-y-1.5">
                            <label class="label">Allowance</label>
                            <input class="input" type="number" step="0.5" v-model="editForm.allowance" />
                          </div>
                        </div>
                        <div class="flex flex-wrap gap-6">
                          <label v-for="chk in [
                            { key: 'is_admin', label: 'Administrator' },
                            { key: 'auto_approve', label: 'Auto-approve requests' },
                            { key: 'activated', label: 'Account activated' }
                          ]" :key="chk.key" class="flex items-center gap-2 cursor-pointer group">
                            <input v-model="(editForm as any)[chk.key]" type="checkbox" class="w-4 h-4 rounded-md border-slate-300 dark:border-slate-600 text-brand-600 focus-visible:ring-2 focus-visible:ring-brand-500/40" />
                            <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{{ chk.label }}</span>
                          </label>
                        </div>
                        <div class="flex gap-2">
                          <button class="btn btn-primary" type="submit">Save changes</button>
                          <button class="btn btn-ghost" type="button" @click="cancelEdit">Cancel</button>
                        </div>
                      </form>

                      <div class="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
                        <div class="flex items-center gap-2">
                          <span class="w-1.5 h-1.5 rounded-full bg-accent-500"></span>
                          <h4 class="text-xs font-bold text-accent-600 dark:text-accent-400 uppercase tracking-widest">Manual allowance adjustment</h4>
                        </div>
                        <div class="flex items-end gap-4 max-w-lg">
                          <div class="space-y-1.5">
                            <label class="label">Year</label>
                            <input class="input !w-24" type="number" v-model.number="adjustYear" />
                          </div>
                          <div class="space-y-1.5 flex-grow">
                            <label class="label">Adjustment (days)</label>
                            <input class="input" type="number" step="0.5" v-model="adjustValue" placeholder="e.g. 1 or -1" />
                          </div>
                          <button class="btn btn-accent" type="button" @click="applyAdjustment(u.id)">Apply</button>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </transition>
            </template>
            <tr v-if="!loading && !filteredUsers.length">
              <td colspan="4" class="px-6 py-16">
                <div class="flex flex-col items-center text-center gap-3">
                  <div class="w-14 h-14 rounded-2xl bg-brand-50 dark:bg-brand-900/20 text-brand-500 dark:text-brand-400 flex items-center justify-center">
                    <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                  </div>
                  <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">{{ users.length ? 'No users in this department' : 'No users yet' }}</p>
                  <p class="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{{ users.length ? 'Try a different department filter.' : 'Add your first team member to start managing leave and allowances.' }}</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
