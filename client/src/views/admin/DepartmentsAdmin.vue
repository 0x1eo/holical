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
  <div class="space-y-8">
    <header>
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">Structure</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Departments</h1>
    </header>

    <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400">
      {{ error }}
    </div>
    <div v-if="notice" class="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400">
      {{ notice }}
    </div>

    <div class="card flex items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <span v-if="loading" class="text-sm text-slate-400 dark:text-slate-500 italic">Loading departments…</span>
        <span v-else class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-full text-[0.7rem] font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {{ departments.length }} total
        </span>
      </div>
      <button class="btn btn-primary sm" @click="toggleAdd">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-if="!showAdd"><path d="M12 5v14M5 12h14"/></svg>
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" v-else><path d="M18 6 6 18M6 6l12 12"/></svg>
        {{ showAdd ? 'Cancel' : 'Add department' }}
      </button>
    </div>

    <transition name="pop">
      <div v-if="showAdd" class="card space-y-6 bg-brand-50/30 dark:bg-brand-900/5 border-brand-100 dark:border-brand-900/30">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">New department</h3>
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
              <label class="label">Manager (Boss)</label>
              <select class="input" v-model="addForm.boss_id">
                <option :value="null">No manager</option>
                <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
              </select>
            </div>
          </div>
          <div class="flex flex-wrap gap-6">
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.include_public_holidays" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Include public holidays</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="addForm.is_accrued_allowance" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Accrued allowance</span>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit">Create Department</button>
            <button class="btn btn-ghost" type="button" @click="toggleAdd">Cancel</button>
          </div>
        </form>
      </div>
    </transition>

    <div class="card !p-0 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
            <tr>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Allowance</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Manager</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Members</th>
              <th class="px-6 py-4 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="d in departments" :key="d.id" class="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
              <td class="px-6 py-4">
                <span class="font-bold text-slate-900 dark:text-white">{{ d.name }}</span>
              </td>
              <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">
                {{ d.allowance }} <span class="text-[0.6rem] uppercase opacity-50 ml-0.5">days</span>
              </td>
              <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{{ d.boss_name || '–' }}</td>
              <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                  <span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.65rem] font-black text-slate-500 dark:text-slate-400 uppercase" title="Department members">{{ d.user_count }} members</span>
                  <span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.65rem] font-black text-slate-500 dark:text-slate-400 uppercase" title="Department supervisors">{{ d.supervisor_ids.length }} supervisors</span>
                </div>
              </td>
              <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button class="btn btn-ghost sm !py-1 !px-3" @click="startEdit(d)">Edit</button>
                  <button class="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 transition-all" @click="remove(d)" title="Delete">
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!loading && !departments.length">
              <td colspan="5" class="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400 italic">No departments yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Edit Section -->
    <transition name="pop">
      <div v-if="editingId != null" class="card space-y-8 border-brand-200 dark:border-brand-800">
        <div class="flex items-center justify-between">
          <h3 class="text-xl font-bold text-slate-900 dark:text-white">Edit: {{ editForm.name }}</h3>
          <button class="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" @click="cancelEdit">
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
              <label class="label">Manager (Boss)</label>
              <select class="input" v-model="editForm.boss_id">
                <option :value="null">No manager</option>
                <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
              </select>
            </div>
          </div>
          <div class="flex flex-wrap gap-6">
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="editForm.include_public_holidays" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Include public holidays</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer group">
              <input type="checkbox" v-model="editForm.is_accrued_allowance" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Accrued allowance</span>
            </label>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="submit">Save Settings</button>
          </div>
        </form>

        <div class="pt-8 border-t border-slate-100 dark:border-slate-800 space-y-6">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Supervisors</h3>
            <button class="btn btn-ghost sm" type="button" @click="saveSupervisors">Save supervisors</button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl">
            <label v-for="u in users" :key="u.id" class="flex items-center gap-2 cursor-pointer group">
              <input
                type="checkbox"
                :checked="editSupervisors.includes(u.id)"
                @change="toggleSupervisor(u.id)"
                class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
              />
              <span class="text-xs font-medium text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{{ u.name }}</span>
            </label>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>
