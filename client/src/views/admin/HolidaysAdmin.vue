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
  <div class="rise">
    <header class="head">
      <p class="kicker">Calendar</p>
      <h1>Bank holidays</h1>
    </header>

    <div v-if="error" class="alert alert--error">{{ error }}</div>
    <div v-if="success" class="alert alert--ok">{{ success }}</div>

    <section class="card">
      <h2 class="card-title">Add holiday</h2>
      <form class="form-row" @submit.prevent="addHoliday">
        <div class="field grow">
          <label for="h-name">Name</label>
          <input
            id="h-name"
            class="input"
            v-model="newName"
            type="text"
            placeholder="e.g. New Year's Day"
          />
        </div>
        <div class="field">
          <label for="h-date">Date</label>
          <input id="h-date" class="input" v-model="newDate" type="date" />
        </div>
        <button class="btn" type="submit">Add</button>
      </form>
    </section>

    <section class="card">
      <h2 class="card-title">Import defaults</h2>
      <form class="form-row" @submit.prevent="importDefaults">
        <div class="field">
          <label for="h-country">Country</label>
          <select id="h-country" class="input" v-model="importCountry">
            <option value="GB">United Kingdom (GB)</option>
            <option value="US">United States (US)</option>
            <option value="PT">Portugal (PT)</option>
          </select>
        </div>
        <div class="field">
          <label for="h-year">Year</label>
          <input
            id="h-year"
            class="input"
            v-model.number="importYear"
            type="number"
            min="1970"
            max="2999"
          />
        </div>
        <button class="btn btn--ghost" type="submit">Import</button>
      </form>
    </section>

    <section class="card">
      <h2 class="card-title">Holidays</h2>
      <p v-if="loading" class="muted">Loading…</p>
      <p v-else-if="!sorted.length" class="muted">No holidays yet.</p>
      <ul v-else class="list">
        <li v-for="h in sorted" :key="h.id ?? h.date + h.name" class="row">
          <span class="tag">{{ fmtDate(h.date) }}</span>
          <span class="name">{{ h.name }}</span>
          <button
            v-if="h.id != null"
            class="btn btn--ghost sm del"
            type="button"
            @click="remove(h)"
          >
            Delete
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.kicker {
  text-transform: uppercase;
  letter-spacing: 0.2em;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--accent-ink);
  margin: 0 0 0.4rem;
}
.head h1 {
  font-size: clamp(2rem, 4vw, 2.6rem);
  margin-bottom: 1.5rem;
}
.card {
  padding: 1.5rem;
  margin-bottom: 1.25rem;
}
.card-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--ink);
  margin: 0 0 1rem;
}
.form-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.85rem;
}
.field.grow {
  flex: 1 1 16rem;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.row {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--border);
}
.row:last-child {
  border-bottom: none;
}
.name {
  flex: 1 1 auto;
  color: var(--ink);
  font-weight: 600;
}
.del {
  flex: 0 0 auto;
}
.muted {
  color: var(--ink-mute);
}
</style>
