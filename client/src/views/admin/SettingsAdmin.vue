<script setup lang="ts">
import { ref, reactive, onActivated } from 'vue';
import { api, type Company } from '../../api';

const loading = ref(false);
const error = ref('');
const success = ref('');

const integrationToken = ref<string | null>(null);

const form = reactive({
  name: '',
  country: '',
  timezone: '',
  date_format: '',
  default_allowance: 0,
  carry_over: 0,
  is_team_view_hidden: false,
  share_all_absences: false,
  is_readonly: false,
  company_wide_message: '' as string,
});

const fromYear = ref<number>(new Date().getFullYear() - 1);
const carryOverResult = ref('');

function clearMessages() {
  error.value = '';
  success.value = '';
}

function applyCompany(c: Company) {
  form.name = c.name;
  form.country = c.country;
  form.timezone = c.timezone;
  form.date_format = c.date_format;
  form.default_allowance = c.default_allowance;
  form.carry_over = c.carry_over;
  form.is_team_view_hidden = c.is_team_view_hidden;
  form.share_all_absences = c.share_all_absences;
  form.is_readonly = c.is_readonly;
  form.company_wide_message = c.company_wide_message ?? '';
  integrationToken.value = c.integration_api_token ?? null;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { company } = await api.company();
    applyCompany(company);
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

onActivated(load);

async function saveGeneral() {
  clearMessages();
  try {
    const { company } = await api.updateCompany({
      name: form.name,
      country: form.country,
      timezone: form.timezone,
      date_format: form.date_format,
      default_allowance: Number(form.default_allowance),
      carry_over: Number(form.carry_over),
    });
    applyCompany(company);
    success.value = 'General settings saved.';
  } catch (e: any) {
    error.value = e.message;
  }
}

async function savePolicies() {
  clearMessages();
  try {
    const { company } = await api.updateCompany({
      is_team_view_hidden: form.is_team_view_hidden,
      share_all_absences: form.share_all_absences,
      is_readonly: form.is_readonly,
      company_wide_message: form.company_wide_message === '' ? null : form.company_wide_message,
    });
    applyCompany(company);
    success.value = 'Policies saved.';
  } catch (e: any) {
    error.value = e.message;
  }
}

async function runCarryOver() {
  clearMessages();
  carryOverResult.value = '';
  try {
    const { results } = await api.carryOver(Number(fromYear.value));
    carryOverResult.value = `Carry-over complete — ${results.length} user${results.length === 1 ? '' : 's'} processed.`;
    success.value = carryOverResult.value;
  } catch (e: any) {
    error.value = e.message;
  }
}

async function generateToken() {
  clearMessages();
  try {
    const { integration_api_token } = await api.genIntegrationToken();
    integrationToken.value = integration_api_token;
    success.value = 'Integration token generated.';
  } catch (e: any) {
    error.value = e.message;
  }
}

async function disableToken() {
  clearMessages();
  try {
    await api.clearIntegrationToken();
    integrationToken.value = null;
    success.value = 'Integration token disabled.';
  } catch (e: any) {
    error.value = e.message;
  }
}
</script>

<template>
  <div class="rise">
    <header class="head">
      <p class="kicker">Administration</p>
      <h1>Company settings</h1>
    </header>

    <p v-if="error" class="alert alert--error">{{ error }}</p>
    <p v-if="success" class="alert alert--ok">{{ success }}</p>

    <p v-if="loading" class="muted">Loading…</p>

    <template v-else>
      <section class="card">
        <h2 class="card-title">General</h2>
        <form class="form-grid" @submit.prevent="saveGeneral">
          <div class="field">
            <label>Company name</label>
            <input class="input" type="text" v-model="form.name" placeholder="Acme Ltd" />
          </div>
          <div class="field">
            <label>Country</label>
            <input class="input" type="text" v-model="form.country" placeholder="GB / US / PT" />
          </div>
          <div class="field">
            <label>Timezone</label>
            <input class="input" type="text" v-model="form.timezone" placeholder="Europe/London" />
          </div>
          <div class="field">
            <label>Date format</label>
            <input class="input" type="text" v-model="form.date_format" placeholder="YYYY-MM-DD" />
          </div>
          <div class="field">
            <label>Default allowance (days)</label>
            <input class="input" type="number" step="0.5" v-model.number="form.default_allowance" />
          </div>
          <div class="field">
            <label>Carry-over (days)</label>
            <input class="input" type="number" step="0.5" v-model.number="form.carry_over" />
          </div>
          <div class="form-actions">
            <button class="btn" type="submit">Save</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h2 class="card-title">Policies</h2>
        <form class="form-grid" @submit.prevent="savePolicies">
          <div class="field checks">
            <label class="check">
              <input type="checkbox" v-model="form.is_team_view_hidden" />
              Hide team view from employees
            </label>
            <label class="check">
              <input type="checkbox" v-model="form.share_all_absences" />
              Share all absences across the company
            </label>
            <label class="check">
              <input type="checkbox" v-model="form.is_readonly" />
              Read-only mode (lock changes)
            </label>
          </div>
          <div class="field full">
            <label>Company-wide message</label>
            <textarea
              class="input"
              rows="4"
              v-model="form.company_wide_message"
              placeholder="Optional banner shown to everyone"
            ></textarea>
          </div>
          <div class="form-actions">
            <button class="btn" type="submit">Save</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h2 class="card-title">Carry-over</h2>
        <p class="muted hint">
          Carries unused allowance from the selected year over into the next year for all users.
        </p>
        <div class="inline-row">
          <div class="field">
            <label>From year</label>
            <input class="input" type="number" v-model.number="fromYear" />
          </div>
          <div class="field inline-action">
            <button class="btn" type="button" @click="runCarryOver">Run carry-over</button>
          </div>
        </div>
        <p v-if="carryOverResult" class="muted result">{{ carryOverResult }}</p>
      </section>

      <section class="card">
        <h2 class="card-title">Integration API</h2>
        <p class="muted hint">
          The integration API base URL is <code>/integration/v1</code>. Use the token below as a Bearer
          credential to authenticate requests.
        </p>
        <div class="field full">
          <label>Current token</label>
          <div class="token-row">
            <code v-if="integrationToken" class="token">{{ integrationToken }}</code>
            <span v-else class="muted">Not enabled</span>
            <span v-if="integrationToken" class="tag">Active</span>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn" type="button" @click="generateToken">
            {{ integrationToken ? 'Regenerate token' : 'Generate token' }}
          </button>
          <button
            class="btn btn--ghost"
            type="button"
            :disabled="!integrationToken"
            @click="disableToken"
          >
            Disable
          </button>
        </div>
      </section>
    </template>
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

.field.full {
  grid-column: 1 / -1;
}

.field.checks {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: .75rem;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: .5rem;
  color: var(--ink-soft);
  font-size: .9rem;
  cursor: pointer;
}

textarea.input {
  resize: vertical;
  font: inherit;
}

.form-actions {
  grid-column: 1 / -1;
  display: flex;
  gap: .75rem;
  margin-top: .5rem;
}

.inline-row {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 1rem;
}
.inline-row .field {
  min-width: 160px;
}
.inline-action {
  align-self: end;
}

.hint {
  margin: 0 0 1rem;
}
.result {
  margin: 1rem 0 0;
  color: var(--ink-soft);
}

.token-row {
  display: flex;
  align-items: center;
  gap: .6rem;
  flex-wrap: wrap;
}
.token {
  display: inline-block;
  padding: .45rem .65rem;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--ink);
  font-size: .85rem;
  word-break: break-all;
}
code {
  background: var(--surface-2);
  padding: .1rem .35rem;
  border-radius: 4px;
  color: var(--ink);
}
</style>
