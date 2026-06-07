<script setup lang="ts">
import { ref, computed, onActivated } from 'vue'
import { api, type Holiday } from '../../api'

const holidays = ref<Holiday[]>([])
const loading = ref(false)
const error = ref('')
const success = ref('')

const newName = ref('')
const newDate = ref('')

const importCountry = ref<'GB' | 'US' | 'PT'>('GB')
const importYear = ref(new Date().getFullYear())

const sorted = computed(() =>
  [...holidays.value].sort((a, b) => a.date.localeCompare(b.date))
)

function fmtDate(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await api.holidays()
    holidays.value = res.holidays
  } catch (e: any) {
    error.value = e?.message || 'Failed to load holidays'
  } finally {
    loading.value = false
  }
}

async function addHoliday() {
  error.value = ''
  success.value = ''
  if (!newName.value.trim() || !newDate.value) {
    error.value = 'Please provide a name and a date.'
    return
  }
  try {
    await api.createHoliday(newName.value.trim(), newDate.value)
    newName.value = ''
    newDate.value = ''
    await load()
  } catch (e: any) {
    error.value = e?.message || 'Failed to add holiday'
  }
}

async function importDefaults() {
  error.value = ''
  success.value = ''
  try {
    const res = await api.importHolidays(importCountry.value, importYear.value)
    success.value = `Imported ${res.imported} holiday${res.imported === 1 ? '' : 's'}.`
    await load()
  } catch (e: any) {
    error.value = e?.message || 'Failed to import holidays'
  }
}

async function remove(h: Holiday) {
  if (h.id == null) return
  if (!confirm(`Delete "${h.name}" (${fmtDate(h.date)})?`)) return
  error.value = ''
  success.value = ''
  try {
    await api.deleteHoliday(h.id)
    await load()
  } catch (e: any) {
    error.value = e?.message || 'Failed to delete holiday'
  }
}

onActivated(load)
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="eyebrow mb-1">Calendar</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Bank holidays</h1>
      <p class="text-slate-500 dark:text-slate-400 mt-1">Manage the public and bank holidays that count against everyone's calendar.</p>
    </header>

    <div v-if="error" class="notice notice-error">
      {{ error }}
    </div>
    <div v-if="success" class="notice notice-success">
      {{ success }}
    </div>

    <div class="grid lg:grid-cols-2 gap-8">
      <!-- Add Holiday Form -->
      <section class="card space-y-6 transition-shadow hover:shadow-soft-lg">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-3">
          <span class="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-brand-50 dark:bg-brand-500/10 text-brand-600 dark:text-brand-400">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
          </span>
          Add holiday
        </h2>
        <form class="space-y-4" @submit.prevent="addHoliday">
          <div class="grid sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label for="h-name" class="label">Name</label>
              <input id="h-name" class="input" v-model="newName" type="text" placeholder="e.g. New Year's Day" />
            </div>
            <div class="space-y-1.5">
              <label for="h-date" class="label">Date</label>
              <input id="h-date" class="input" v-model="newDate" type="date" />
            </div>
          </div>
          <button class="btn btn-primary w-full" type="submit">Add Holiday</button>
        </form>
      </section>

      <!-- Import Defaults Form -->
      <section class="card space-y-6 transition-shadow hover:shadow-soft-lg">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-3">
          <span class="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
          </span>
          Import defaults
        </h2>
        <form class="space-y-4" @submit.prevent="importDefaults">
          <div class="grid sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label for="h-country" class="label">Country</label>
              <select id="h-country" class="input" v-model="importCountry">
                <option value="GB">United Kingdom (GB)</option>
                <option value="US">United States (US)</option>
                <option value="PT">Portugal (PT)</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label for="h-year" class="label">Year</label>
              <input id="h-year" class="input" v-model.number="importYear" type="number" min="1970" max="2999" />
            </div>
          </div>
          <button class="btn btn-accent w-full" type="submit">Import for {{ importYear }}</button>
        </form>
      </section>
    </div>

    <!-- Holidays List -->
    <section class="card !p-0 overflow-hidden">
      <div class="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">Active holidays</h2>
        <span class="badge badge-neutral">{{ sorted.length }} total</span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30">
            <tr>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Date</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="h in sorted" :key="h.id ?? h.date + h.name" class="group hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
              <td class="px-6 py-4">
                <span class="inline-block px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-mono font-bold text-slate-600 dark:text-slate-400">
                  {{ fmtDate(h.date) }}
                </span>
              </td>
              <td class="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white">{{ h.name }}</td>
              <td class="px-6 py-4 text-right">
                <button
                  v-if="h.id != null"
                  class="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                  type="button"
                  @click="remove(h)"
                  title="Delete Holiday"
                  :aria-label="`Delete holiday ${h.name}`"
                >
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
                </button>
              </td>
            </tr>
            <tr v-if="!loading && !sorted.length">
              <td colspan="3" class="px-6 py-16">
                <div class="flex flex-col items-center text-center">
                  <div class="w-14 h-14 flex items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/10 text-brand-500 dark:text-brand-400 mb-4">
                    <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                  </div>
                  <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">No holidays yet</p>
                  <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">Add one manually or import a country's defaults to get started.</p>
                </div>
              </td>
            </tr>
            <tr v-if="loading">
              <td colspan="3" class="px-6 py-16">
                <div class="flex flex-col items-center text-center gap-3">
                  <div class="w-8 h-8 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin"></div>
                  <p class="text-sm font-medium text-slate-400 dark:text-slate-500">Loading holidays…</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
