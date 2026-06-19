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
  min_present: 0,
});

const editingId = ref<number | null>(null);
const editForm = reactive({
  name: '',
  allowance: 22,
  boss_id: null as number | null,
  include_public_holidays: true,
  is_accrued_allowance: false,
  min_present: 0,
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
  addForm.min_present = 0;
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
      min_present: addForm.min_present,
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
  editForm.min_present = d.min_present;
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
      min_present: editForm.min_present,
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
  <div class="space-y-8">
    <header>
      <p class="eyebrow mb-1">Structure</p>
      <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">Departments</h1>
      <p class="text-slate-500 dark:text-slate-400 mt-1">Manage teams, allowances and supervisors.</p>
    </header>

    <div v-if="error" class="notice notice-error flex items-start gap-3" role="alert">
      <svg class="w-5 h-5 shrink-0 mt-px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      <span>{{ error }}</span>
    </div>
    <div v-if="notice" class="notice notice-success flex items-start gap-3" role="status">
      <svg class="w-5 h-5 shrink-0 mt-px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
      <span>{{ notice }}</span>
    </div>

    <div class="card flex items-center justify-between gap-4 shadow-soft">
      <div class="flex items-center gap-2">
        <span v-if="loading" class="flex items-center gap-2 text-sm text-slate-400 dark:text-slate-500 italic">
          <span class="w-4 h-4 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" aria-hidden="true"></span>
          Loading departments...
        </span>
        <span v-else class="badge badge-neutral">{{ departments.length }} total</span>
      </div>
      <button class="btn btn-primary btn-sm" @click="toggleAdd">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-if="!showAdd"><path d="M12 5v14M5 12h14"/></svg>
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-else><path d="M18 6 6 18M6 6l12 12"/></svg>
        {{ showAdd ? 'Cancel' : 'Add department' }}
      </button>
    </div>

    <transition name="pop">
      <div v-if="showAdd" class="card space-y-6 bg-brand-50/30 dark:bg-brand-900/5 border-brand-100 dark:border-brand-900/30 shadow-soft">
        <div class="flex items-center gap-3">
          <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 shrink-0" aria-hidden="true">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          </span>
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">New department</h3>
        </div>
        <form class="space-y-6" @submit.prevent="create">
          <div class="grid sm:grid-cols-3 gap-6">
            <div class="space-y-1.5">
              <label class="label">Name</label>
              <input class="input" v-model="addForm.name" required placeholder="e.g. Engineering" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Allowance (days)</label>
              <input class="input" type="number" step="0.5" v-model.number="addForm.allowance" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Manager</label>
              <select class="input" v-model="addForm.boss_id">
                <option :value="null">No manager</option>
                <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="label">Minimum present</label>
              <input class="input" type="number" min="0" step="1" v-model.number="addForm.min_present" />
              <p class="text-xs text-slate-400 dark:text-slate-500">Block bookings that leave fewer than this many members present. 0 = no limit.</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-6">
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.include_public_holidays" class="w-4 h-4 rounded-md text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Include public holidays</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.is_accrued_allowance" class="w-4 h-4 rounded-md text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Accrued allowance</span>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit">Create department</button>
            <button class="btn btn-ghost" type="button" @click="toggleAdd">Cancel</button>
          </div>
        </form>
      </div>
    </transition>

    <div class="card !p-0 overflow-hidden shadow-soft">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Allowance</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Manager</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Members</th>
              <th class="px-6 py-4 text-[0.65rem] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="d in departments" :key="d.id" class="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
              <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                  <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 shrink-0" aria-hidden="true">
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/></svg>
                  </span>
                  <span class="font-bold text-slate-900 dark:text-white">{{ d.name }}</span>
                </div>
              </td>
              <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                {{ d.allowance }} <span class="text-[0.6rem] uppercase opacity-50 ml-0.5">days</span>
              </td>
              <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{{ d.boss_name || '-' }}</td>
              <td class="px-6 py-4">
                <div class="flex items-center gap-2">
                  <span class="badge badge-neutral" title="Department members">{{ d.user_count }} members</span>
                  <span class="badge badge-accent" title="Department supervisors">{{ d.supervisor_ids.length }} supervisors</span>
                </div>
              </td>
              <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button class="btn btn-ghost btn-sm" @click="startEdit(d)">Edit</button>
                  <button class="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 transition-all" @click="remove(d)" title="Delete" aria-label="Delete department">
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 6 1 14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2l1-14M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 6h18M10 11v6M14 11v6"/></svg>
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!loading && !departments.length">
              <td colspan="5" class="px-6 py-16">
                <div class="flex flex-col items-center text-center gap-4">
                  <span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/10 text-brand-500 dark:text-brand-400" aria-hidden="true">
                    <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/></svg>
                  </span>
                  <div class="space-y-1">
                    <p class="font-bold text-slate-900 dark:text-white">No departments yet</p>
                    <p class="text-sm text-slate-500 dark:text-slate-400">Create your first department to start organising your teams.</p>
                  </div>
                  <button class="btn btn-primary btn-sm" @click="toggleAdd" v-if="!showAdd">Add department</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <transition name="pop">
      <div v-if="editingId != null" class="card space-y-8 border-brand-200 dark:border-brand-800 shadow-soft-lg">
        <div class="flex items-center justify-between gap-4">
          <div class="min-w-0">
            <p class="eyebrow mb-1">Editing</p>
            <h3 class="text-xl font-bold text-slate-900 dark:text-white truncate">{{ editForm.name }}</h3>
          </div>
          <button class="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 transition-colors" @click="cancelEdit" aria-label="Close editor">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <form class="space-y-6" @submit.prevent="saveEdit">
          <div class="grid sm:grid-cols-3 gap-6">
            <div class="space-y-1.5">
              <label class="label">Name</label>
              <input class="input" v-model="editForm.name" required />
            </div>
            <div class="space-y-1.5">
              <label class="label">Allowance (days)</label>
              <input class="input" type="number" step="0.5" v-model.number="editForm.allowance" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Manager</label>
              <select class="input" v-model="editForm.boss_id">
                <option :value="null">No manager</option>
                <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="label">Minimum present</label>
              <input class="input" type="number" min="0" step="1" v-model.number="editForm.min_present" />
              <p class="text-xs text-slate-400 dark:text-slate-500">Block bookings that leave fewer than this many members present. 0 = no limit.</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-6">
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="editForm.include_public_holidays" class="w-4 h-4 rounded-md text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Include public holidays</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="editForm.is_accrued_allowance" class="w-4 h-4 rounded-md text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Accrued allowance</span>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit">Save settings</button>
          </div>
        </form>

        <div class="pt-8 border-t border-slate-100 dark:border-slate-800 space-y-6">
          <div class="flex items-center justify-between gap-4">
            <div class="flex items-center gap-3 min-w-0">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-100 dark:bg-accent-500/15 text-accent-600 dark:text-accent-300 shrink-0" aria-hidden="true">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </span>
              <div class="min-w-0">
                <h3 class="text-lg font-bold text-slate-900 dark:text-white">Supervisors</h3>
                <p class="text-xs text-slate-500 dark:text-slate-400">{{ editSupervisors.length }} selected</p>
              </div>
            </div>
            <button class="btn btn-accent btn-sm shrink-0" type="button" @click="saveSupervisors">Save supervisors</button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl">
            <label v-for="u in users" :key="u.id" class="flex items-center gap-2 cursor-pointer group rounded-lg px-2.5 py-2 hover:bg-white dark:hover:bg-slate-800/60 transition-colors">
              <input
                type="checkbox"
                :checked="editSupervisors.includes(u.id)"
                @change="toggleSupervisor(u.id)"
                class="w-4 h-4 rounded-md text-accent-600 focus:ring-accent-500"
              />
              <span class="text-xs font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors truncate">{{ u.name }}</span>
            </label>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>
