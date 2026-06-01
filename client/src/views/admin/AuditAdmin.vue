<script setup lang="ts">
import { onActivated, ref } from 'vue';
import { api } from '../../api';

const tab = ref<'changes' | 'emails'>('changes');
const entityType = ref<string>('');
const changes = ref<any[]>([]);
const emails = ref<any[]>([]);
const emailsLoaded = ref(false);
const error = ref('');

const ENTITY_TYPES = ['', 'USER', 'LEAVE', 'COMPANY', 'DEPARTMENT'];

function when(ts: string) {
  return new Date(ts).toLocaleString();
}

async function loadChanges() {
  error.value = '';
  try {
    changes.value = (await api.audit(entityType.value || undefined)).audit;
  } catch (e: any) {
    error.value = e?.message ?? 'Failed to load audit log.';
  }
}

async function loadEmails() {
  error.value = '';
  try {
    emails.value = (await api.emailAudit()).emails;
    emailsLoaded.value = true;
  } catch (e: any) {
    error.value = e?.message ?? 'Failed to load email log.';
  }
}

function switchTab(t: 'changes' | 'emails') {
  tab.value = t;
  if (t === 'emails' && !emailsLoaded.value) loadEmails();
}

onActivated(loadChanges);
</script>

<template>
  <div class="rise">
    <header class="head">
      <p class="kicker">Compliance</p>
      <h1>Audit log</h1>
    </header>

    <div class="tabs">
      <button class="tab" :class="{ on: tab === 'changes' }" @click="switchTab('changes')">Changes</button>
      <button class="tab" :class="{ on: tab === 'emails' }" @click="switchTab('emails')">Emails</button>
    </div>

    <div v-if="error" class="alert alert--error" style="margin-bottom:1rem">{{ error }}</div>

    <!-- Changes -->
    <div v-if="tab === 'changes'" class="card">
      <div class="filters">
        <label class="muted">Entity</label>
        <select v-model="entityType" class="input" @change="loadChanges">
          <option v-for="t in ENTITY_TYPES" :key="t" :value="t">{{ t || 'All' }}</option>
        </select>
        <span class="muted count">{{ changes.length }} entries</span>
      </div>

      <p v-if="!changes.length" class="muted empty">No changes recorded.</p>
      <table v-else>
        <thead>
          <tr><th>When</th><th>Who</th><th>Entity</th><th>Change</th></tr>
        </thead>
        <tbody>
          <tr v-for="a in changes" :key="a.id">
            <td class="nowrap">{{ when(a.created_at) }}</td>
            <td>{{ a.by_user_name || 'system' }}</td>
            <td><span class="tag">{{ a.entity_type }} #{{ a.entity_id }}</span></td>
            <td>
              <strong>{{ a.attribute }}</strong>:
              <span class="muted">{{ a.old_value ?? '–' }}</span> →
              <span>{{ a.new_value ?? '–' }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Emails -->
    <div v-else class="card">
      <p v-if="!emails.length" class="muted empty">No emails sent yet.</p>
      <table v-else>
        <thead>
          <tr><th>When</th><th>To</th><th>Recipient</th><th>Subject</th></tr>
        </thead>
        <tbody>
          <tr v-for="e in emails" :key="e.id">
            <td class="nowrap">{{ when(e.created_at) }}</td>
            <td>{{ e.email }}</td>
            <td>{{ e.user_name || '–' }}</td>
            <td>{{ e.subject }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.kicker { text-transform: uppercase; letter-spacing: .2em; font-size: .72rem; font-weight: 700; color: var(--accent-ink); margin: 0 0 .4rem; }
.head h1 { font-size: clamp(2rem, 4vw, 2.6rem); margin-bottom: 1.5rem; }
.card { padding: 1.5rem; margin-bottom: 1.25rem; }
.tabs { display: flex; gap: .5rem; margin-bottom: 1rem; }
.tab { border: 1px solid var(--border-strong); background: var(--surface); border-radius: 999px; padding: .5rem 1rem; font-weight: 600; cursor: pointer; color: var(--ink-soft); }
.tab.on { background: color-mix(in oklab, var(--accent) 14%, transparent); border-color: var(--accent); color: var(--accent-ink); }
.filters { display: flex; align-items: center; gap: .6rem; margin-bottom: 1rem; }
.filters .input { width: auto; }
.count { margin-left: auto; }
.empty { padding: 1rem 0; }
table { width: 100%; border-collapse: collapse; font-size: .9rem; }
th { text-align: left; font-size: .72rem; text-transform: uppercase; letter-spacing: .05em; color: var(--ink-mute); padding: .5rem; border-bottom: 1px solid var(--border); }
td { padding: .55rem .5rem; border-bottom: 1px solid var(--border); vertical-align: top; }
.nowrap { white-space: nowrap; color: var(--ink-soft); }
</style>
