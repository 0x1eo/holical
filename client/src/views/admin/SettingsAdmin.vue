<script setup lang="ts">
import { ref, reactive, computed, watch, onActivated, onDeactivated } from 'vue';
import { api, type Company } from '../../api';
import { applyBranding, DEFAULT_BRAND, DEFAULT_ACCENT } from '../../stores/branding';
import { readableOn } from '../../lib/palette';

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
  brand_color: DEFAULT_BRAND,
  accent_color: DEFAULT_ACCENT,
  daily_digest_enabled: false,
  daily_digest_recipients: '' as string,
});

const BRAND_PRESETS = ['#2552a0', '#2563eb', '#0ea5e9', '#0f766e', '#6366f1', '#f43f5e', '#10b981', '#0f172a'];
const ACCENT_PRESETS = ['#0e7490', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#84cc16', '#64748b'];

const HEX = /^#[0-9a-fA-F]{6}$/;

const savedBrand = ref(DEFAULT_BRAND);
const savedAccent = ref(DEFAULT_ACCENT);
const brandingDirty = computed(
  () => form.brand_color !== savedBrand.value || form.accent_color !== savedAccent.value,
);

const brandOn = computed(() => readableOn(form.brand_color));

watch(
  () => [form.brand_color, form.accent_color] as const,
  ([b, a]) => {
    if (HEX.test(b) && HEX.test(a)) applyBranding(b, a);
  },
);

function resetBranding() {
  form.brand_color = DEFAULT_BRAND;
  form.accent_color = DEFAULT_ACCENT;
}

async function saveBranding() {
  clearMessages();
  if (!HEX.test(form.brand_color) || !HEX.test(form.accent_color)) {
    error.value = 'Colours must be 6-digit hex values like #2552a0.';
    return;
  }
  try {
    const { company } = await api.updateCompany({
      brand_color: form.brand_color,
      accent_color: form.accent_color,
    });
    applyCompany(company);
    applyBranding(company.brand_color, company.accent_color);
    success.value = 'Brand colours saved.';
  } catch (e: any) {
    error.value = e.message;
  }
}

onDeactivated(() => {
  if (brandingDirty.value) applyBranding(savedBrand.value, savedAccent.value);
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
  form.brand_color = c.brand_color ?? DEFAULT_BRAND;
  form.accent_color = c.accent_color ?? DEFAULT_ACCENT;
  form.daily_digest_enabled = c.daily_digest_enabled;
  form.daily_digest_recipients = c.daily_digest_recipients ?? '';
  savedBrand.value = form.brand_color;
  savedAccent.value = form.accent_color;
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

async function saveDigest() {
  clearMessages();
  try {
    const recipients = form.daily_digest_recipients.trim();
    const { company } = await api.updateCompany({
      daily_digest_enabled: form.daily_digest_enabled,
      daily_digest_recipients: recipients === '' ? null : recipients,
    });
    applyCompany(company);
    success.value = 'Daily absence email saved.';
  } catch (e: any) {
    error.value = e.message;
  }
}

const testingEmail = ref(false);
async function sendTestEmail() {
  clearMessages();
  testingEmail.value = true;
  try {
    const r = await api.testEmail();
    if (r.error) {
      error.value = `Test email failed: ${r.error}`;
    } else if (r.delivered) {
      success.value = `Test email sent to ${r.to}.`;
    } else {
      success.value = `Email isn't configured (no SMTP_URL), so the test was recorded in the audit log but not delivered. It would have gone to ${r.to}.`;
    }
  } catch (e: any) {
    error.value = e.message;
  } finally {
    testingEmail.value = false;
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
      <p class="eyebrow mb-1">Administration</p>
      <h1 class="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">Company settings</h1>
    </header>

    <div v-if="error" class="notice notice-error">
      {{ error }}
    </div>
    <div v-if="success" class="notice notice-success">
      {{ success }}
    </div>

    <div v-if="loading" class="p-20 text-center space-y-4">
      <div class="w-10 h-10 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto"></div>
      <p class="text-sm text-slate-400 font-medium italic">Loading configuration...</p>
    </div>

    <div v-else class="space-y-10">
      <section class="card space-y-8">
        <div class="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 class="text-xl font-bold text-slate-900 dark:text-white">Brand &amp; appearance</h2>
            <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Pick your company colours. Changes preview live across the app; the primary colour drives buttons, links and navigation, the accent adds highlights and badges.
            </p>
          </div>
          <span v-if="brandingDirty" class="badge badge-warning">Unsaved preview</span>
        </div>

        <div class="grid lg:grid-cols-2 gap-8">
          <div class="space-y-8">
            <div v-for="picker in [
              { key: 'brand_color', label: 'Primary colour', presets: BRAND_PRESETS },
              { key: 'accent_color', label: 'Accent colour', presets: ACCENT_PRESETS },
            ]" :key="picker.key" class="space-y-3">
              <label class="label">{{ picker.label }}</label>
              <div class="flex items-center gap-3">
                <label class="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-soft cursor-pointer shrink-0">
                  <input
                    type="color"
                    class="absolute -inset-2 w-[calc(100%+1rem)] h-[calc(100%+1rem)] cursor-pointer"
                    v-model="(form as any)[picker.key]"
                  />
                </label>
                <input
                  type="text"
                  class="input font-mono !w-40 uppercase"
                  maxlength="7"
                  spellcheck="false"
                  v-model="(form as any)[picker.key]"
                  placeholder="#2552a0"
                />
              </div>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="c in picker.presets"
                  :key="c"
                  type="button"
                  class="w-7 h-7 rounded-lg border border-black/10 dark:border-white/10 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
                  :class="(form as any)[picker.key].toLowerCase() === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : ''"
                  :style="{ background: c }"
                  :title="c"
                  :aria-label="`Use ${c}`"
                  @click="(form as any)[picker.key] = c"
                ></button>
              </div>
            </div>

            <div class="flex flex-wrap gap-3 pt-2">
              <button class="btn btn-primary" type="button" @click="saveBranding">Save brand colours</button>
              <button class="btn btn-ghost" type="button" @click="resetBranding">Reset to defaults</button>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-6 space-y-5">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2 font-bold tracking-tight text-slate-900 dark:text-white">
                <span class="w-8 h-8 rounded-lg flex items-center justify-center" :style="{ background: form.brand_color, color: brandOn }">
                  <svg class="w-5 h-5" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <rect x="10.6" y="2.5" width="2.6" height="6.5" rx="1.3" fill="currentColor" />
                    <rect x="18.8" y="2.5" width="2.6" height="6.5" rx="1.3" fill="currentColor" />
                    <rect x="4.5" y="6" width="23" height="22" rx="5.5" fill="currentColor" />
                    <path d="M8 12.2h16" :style="{ stroke: form.brand_color }" stroke-width="1.6" stroke-linecap="round" />
                    <circle cx="12.4" cy="18" r="1.5" :style="{ fill: form.brand_color }" />
                    <circle cx="19.6" cy="18" r="1.5" :style="{ fill: form.brand_color }" />
                    <path d="M12 22.2c1.2 1.8 6.8 1.8 8 0" :style="{ stroke: form.brand_color }" stroke-width="2" stroke-linecap="round" fill="none" />
                  </svg>
                </span>
                <span>{{ form.name || 'HoliCal' }}</span>
              </div>
              <span class="text-[0.65rem] font-bold uppercase tracking-widest text-slate-400">Preview</span>
            </div>

            <div class="flex flex-wrap gap-2">
              <span class="badge badge-brand">Primary</span>
              <span class="badge badge-accent">Accent</span>
              <span class="badge badge-success">Approved</span>
              <span class="badge badge-warning">Pending</span>
            </div>

            <div class="flex flex-wrap gap-3">
              <button class="btn btn-primary !py-2 !px-4 !text-sm" type="button" @click.prevent>Primary action</button>
              <button class="btn btn-accent !py-2 !px-4 !text-sm" type="button" @click.prevent>Accent</button>
            </div>

            <p class="text-sm text-slate-600 dark:text-slate-400">
              Booked time off is tracked here.
              <a href="#" class="font-bold text-brand-600 dark:text-brand-400" @click.prevent>View calendar</a>
            </p>

            <div class="flex items-center gap-3">
              <input class="input !w-auto flex-grow" type="text" placeholder="Focused inputs use the primary ring" />
            </div>
          </div>
        </div>
      </section>

      <section class="card space-y-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">General configuration</h2>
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
          <button class="btn btn-primary" type="submit">Save general settings</button>
        </form>
      </section>

      <section class="card space-y-8">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Policies & messaging</h2>
        <form class="space-y-8" @submit.prevent="savePolicies">
          <div class="flex flex-wrap gap-x-12 gap-y-6">
            <label v-for="chk in [
              { key: 'is_team_view_hidden', label: 'Hide team view from employees' },
              { key: 'share_all_absences', label: 'Share all absences across company' },
              { key: 'is_readonly', label: 'Enable Read-only mode' }
            ]" :key="chk.key" class="flex items-center gap-3 cursor-pointer group">
              <input type="checkbox" v-model="(form as any)[chk.key]" class="w-5 h-5 rounded-md text-brand-600 focus:ring-brand-500" />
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
          <button class="btn btn-primary" type="submit">Save policies</button>
        </form>
      </section>

      <section class="card space-y-8">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Daily absence email</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Send a summary of who is off each day at 9:00 in the company timezone, grouped by team.
          </p>
        </div>
        <form class="space-y-6" @submit.prevent="saveDigest">
          <label class="flex items-center gap-3 cursor-pointer group">
            <input type="checkbox" v-model="form.daily_digest_enabled" class="w-5 h-5 rounded-md text-brand-600 focus:ring-brand-500" />
            <span class="text-sm font-semibold text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">Send the daily absence email</span>
          </label>
          <div class="space-y-1.5">
            <label class="label">Recipients</label>
            <input class="input" type="text" v-model="form.daily_digest_recipients" placeholder="ops@example.com, hr@example.com" />
            <p class="text-xs text-slate-400 dark:text-slate-500">Comma-separated email addresses. Leave blank to disable.</p>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button class="btn btn-primary" type="submit">Save daily email</button>
            <button class="btn btn-ghost" type="button" :disabled="testingEmail" @click="sendTestEmail">
              {{ testingEmail ? 'Sending…' : 'Send test email' }}
            </button>
          </div>
          <p class="text-xs text-slate-400 dark:text-slate-500">
            The test goes to the saved recipients (or to you if none are set). Save first to test the current list.
          </p>
        </form>
      </section>

      <div class="grid lg:grid-cols-2 gap-8">
        <section class="card space-y-6">
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Allowance carry-over</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            Carries unused allowance from the selected year over into the next year for all users based on company limits.
          </p>
          <div class="flex items-end gap-4">
            <div class="space-y-1.5">
              <label class="label">From year</label>
              <input class="input !w-32" type="number" v-model.number="fromYear" />
            </div>
            <button class="btn btn-ghost" type="button" @click="runCarryOver">Run process</button>
          </div>
          <p v-if="carryOverResult" class="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-xs font-mono text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800">
            {{ carryOverResult }}
          </p>
        </section>

        <section class="card space-y-6">
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Integration API</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">
            The integration API base URL is <code class="text-xs bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">/integration/v1</code>. 
            Use the token as a Bearer credential.
          </p>
          <div class="space-y-2">
            <label class="label">Active API token</label>
            <div class="flex items-center gap-3">
              <code v-if="integrationToken" class="flex-grow p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs font-mono text-brand-600 dark:text-brand-400 border border-slate-100 dark:border-slate-800 break-all">
                {{ integrationToken }}
              </code>
              <span v-else class="text-sm text-slate-400 italic">No token active</span>
              <span v-if="integrationToken" class="flex-shrink-0 px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 rounded text-[0.6rem] font-bold uppercase">Active</span>
            </div>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-primary" type="button" @click="generateToken">
              {{ integrationToken ? 'Regenerate' : 'Generate token' }}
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
