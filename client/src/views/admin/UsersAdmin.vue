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
  <div class="space-y-8">
    <header>
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">People</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Users</h1>
    </header>

    <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400">
      {{ error }}
    </div>
    <div v-if="success" class="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400">
      {{ success }}
    </div>

    <div class="card flex items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <span v-if="loading" class="text-sm text-slate-400 dark:text-slate-500 italic">Loading users…</span>
        <span v-else class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-full text-[0.7rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {{ userCount }} total
        </span>
      </div>
      <button class="btn btn-primary sm" @click="showAdd = !showAdd">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-if="!showAdd"><path d="M12 5v14M5 12h14"/></svg>
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-else><path d="M18 6 6 18M6 6l12 12"/></svg>
        {{ showAdd ? 'Cancel' : 'Add user' }}
      </button>
    </div>

    <transition name="pop">
      <div v-if="showAdd" class="card space-y-6 bg-brand-50/30 dark:bg-brand-900/5 border-brand-100 dark:border-brand-900/30">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">New user</h3>
        <form class="space-y-6" @submit.prevent="createUser">
          <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div class="space-y-1.5">
              <label class="label">Email address</label>
              <input class="input" type="email" required v-model="addForm.email" placeholder="person@example.com" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Full Name</label>
              <input class="input" type="text" required v-model="addForm.name" placeholder="John Doe" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Initial Password</label>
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
              <label class="label">Annual Allowance (optional)</label>
              <input class="input" type="number" step="0.5" v-model="addForm.allowance" placeholder="Company default" />
            </div>
          </div>
          <div class="flex flex-wrap gap-6">
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.is_admin" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Administrator</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.auto_approve" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Auto-approve requests</span>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit">Create User</button>
            <button class="btn btn-ghost" type="button" @click="showAdd = false">Cancel</button>
          </div>
        </form>
      </div>
    </transition>

    <div class="card !p-0 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">User</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Department</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Status</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <template v-for="u in users" :key="u.id">
              <tr class="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                <td class="px-6 py-4">
                  <div class="flex items-center gap-3">
                    <div class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-600 dark:text-slate-400 text-xs">
                      {{ u.name.charAt(0) }}
                    </div>
                    <div>
                      <div class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        {{ u.name }}
                        <span v-if="u.is_admin" class="px-1.5 py-0.5 bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 rounded text-[0.6rem] font-black uppercase">Admin</span>
                      </div>
                      <div class="text-[0.7rem] text-slate-400 dark:text-slate-500 font-mono">{{ u.email }}</div>
                    </div>
                  </div>
                </td>
                <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                  {{ u.department_name || deptName(u.department_id) }}
                </td>
                <td class="px-6 py-4">
                  <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[0.65rem] font-black uppercase" :class="u.activated ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-500'">
                    <span class="w-1.5 h-1.5 rounded-full" :class="u.activated ? 'bg-emerald-500' : 'bg-slate-400'"></span>
                    {{ u.activated ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="px-6 py-4 text-right">
                  <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button class="btn btn-ghost sm !py-1 !px-3" @click="editingId === u.id ? cancelEdit() : startEdit(u)">
                      {{ editingId === u.id ? 'Close' : 'Edit' }}
                    </button>
                    <button class="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 transition-all" @click="removeUser(u)" title="Delete User">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
                    </button>
                  </div>
                </td>
              </tr>

              <!-- Inline Editor -->
              <transition name="pop">
                <tr v-if="editingId === u.id" class="bg-slate-50/50 dark:bg-slate-900/50">
                  <td colspan="4" class="px-6 py-8">
                    <div class="space-y-8">
                      <form class="space-y-6" @submit.prevent="saveEdit(u.id)">
                        <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
                          <div class="space-y-1.5">
                            <label class="label">Full Name</label>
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
                            <input v-model="(editForm as any)[chk.key]" type="checkbox" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
                            <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{{ chk.label }}</span>
                          </label>
                        </div>
                        <div class="flex gap-2">
                          <button class="btn btn-primary" type="submit">Save Changes</button>
                          <button class="btn btn-ghost" type="button" @click="cancelEdit">Cancel</button>
                        </div>
                      </form>

                      <div class="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-4">
                        <h4 class="text-xs font-black text-slate-400 uppercase tracking-widest">Manual Allowance Adjustment</h4>
                        <div class="flex items-end gap-4 max-w-lg">
                          <div class="space-y-1.5">
                            <label class="label">Year</label>
                            <input class="input !w-24" type="number" v-model.number="adjustYear" />
                          </div>
                          <div class="space-y-1.5 flex-grow">
                            <label class="label">Adjustment (days)</label>
                            <input class="input" type="number" step="0.5" v-model="adjustValue" placeholder="e.g. 1 or -1" />
                          </div>
                          <button class="btn btn-ghost" @click="applyAdjustment(u.id)">Apply</button>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </transition>
            </template>
            <tr v-if="!loading && !users.length">
              <td colspan="4" class="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400 italic">No users found.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
