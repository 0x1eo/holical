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
    carryOverResult.value = `Carry-over complete: ${results.length} user${results.length === 1 ? '' : 's'} processed.`;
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
  <div class="space-y-12">
    <header>
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">Administration</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Company settings</h1>
    </header>

    <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400">
      {{ error }}
    </div>
    <div v-if="success" class="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400">
      {{ success }}
    </div>

    <div v-if="loading" class="p-20 text-center space-y-4">
      <div class="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto"></div>
      <p class="text-sm text-slate-400 font-medium italic">Loading configuration…</p>
    </div>

    <div v-else class="space-y-10">
      <!-- General Section -->
      <section class="card space-y-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">General Configuration</h2>
        <form class="space-y-6" @submit.prevent="saveGeneral">
          <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div class="space-y-1.5">
              <label class="label">Company name</label>
              <input class="input" type="text" v-model="form.name" placeholder="Acme Ltd" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Country</label>
              <input class="input" type="text" v-model="form.country" placeholder="GB / US / PT" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Timezone</label>
              <input class="input" type="text" v-model="form.timezone" placeholder="Europe/London" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Date format</label>
              <input class="input" type="text" v-model="form.date_format" placeholder="YYYY-MM-DD" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Default allowance (days)</label>
              <input class="input" type="number" step="0.5" v-model.number="form.default_allowance" />
            </div>
            <div class="space-y-1.5">
              <label class="label">Carry-over (days)</label>
              <input class="input" type="number" step="0.5" v-model.number="form.carry_over" />
            </div>
          </div>
          <button class="btn btn-primary" type="submit">Save General Settings</button>
        </form>
      </section>

      <!-- Policies Section -->
      <section class="card space-y-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Policies & Messaging</h2>
        <form class="space-y-8" @submit.prevent="savePolicies">
          <div class="flex flex-wrap gap-x-12 gap-y-6">
            <label v-for="chk in [
              { key: 'is_team_view_hidden', label: 'Hide team view from employees' },
              { key: 'share_all_absences', label: 'Share all absences across company' },
              { key: 'is_readonly', label: 'Enable Read-only mode' }
            ]" :key="chk.key" class="flex items-center gap-3 cursor-pointer group">
              <input type="checkbox" v-model="(form as any)[chk.key]" class="w-5 h-5 rounded text-brand-600 focus:ring-brand-500" />
              <span class="text-sm font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">{{ chk.label }}</span>
            </label>
          </div>
          <div class="space-y-1.5">
            <label class="label">Company-wide message</label>
            <textarea
              class="input min-h-[120px]"
              v-model="form.company_wide_message"
              placeholder="Optional banner shown to everyone..."
            ></textarea>
          </div>
          <button class="btn btn-primary" type="submit">Save Policies</button>
        </form>
      </section>

      <div class="grid lg:grid-cols-2 gap-8">
        <!-- Carry-over Section -->
        <section class="card space-y-6">
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Allowance Carry-over</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            Carries unused allowance from the selected year over into the next year for all users based on company limits.
          </p>
          <div class="flex items-end gap-4">
            <div class="space-y-1.5">
              <label class="label">From year</label>
              <input class="input !w-32" type="number" v-model.number="fromYear" />
            </div>
            <button class="btn btn-ghost" type="button" @click="runCarryOver">Run Process</button>
          </div>
          <p v-if="carryOverResult" class="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-xs font-mono text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800">
            {{ carryOverResult }}
          </p>
        </section>

        <!-- Integration API Section -->
        <section class="card space-y-6">
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Integration API</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            The integration API base URL is <code class="text-xs bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">/integration/v1</code>. 
            Use the token as a Bearer credential.
          </p>
          <div class="space-y-2">
            <label class="label">Active API Token</label>
            <div class="flex items-center gap-3">
              <code v-if="integrationToken" class="flex-grow p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs font-mono text-brand-600 dark:text-brand-400 border border-slate-100 dark:border-slate-800 break-all">
                {{ integrationToken }}
              </code>
              <span v-else class="text-sm text-slate-400 italic">No token active</span>
              <span v-if="integrationToken" class="flex-shrink-0 px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 rounded text-[0.6rem] font-black uppercase">Active</span>
            </div>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="button" @click="generateToken">
              {{ integrationToken ? 'Regenerate' : 'Generate Token' }}
            </button>
            <button
              class="btn btn-ghost"
              type="button"
              :disabled="!integrationToken"
              @click="disableToken"
            >
              Disable
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
