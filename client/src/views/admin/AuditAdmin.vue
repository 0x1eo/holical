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
  <div class="space-y-8">
    <header>
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">Compliance</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Audit log</h1>
    </header>

    <div class="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-fit">
      <button 
        v-for="t in (['changes', 'emails'] as const)" 
        :key="t"
        class="px-4 py-2 rounded-lg text-sm font-bold transition-all"
        :class="tab === t 
          ? 'bg-white dark:bg-slate-800 text-brand-600 dark:text-brand-400 shadow-sm' 
          : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'"
        @click="switchTab(t)"
      >
        {{ t.charAt(0).toUpperCase() + t.slice(1) }}
      </button>
    </div>

    <div v-if="error" class="p-4 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400">
      {{ error }}
    </div>

    <!-- Changes Tab -->
    <div v-if="tab === 'changes'" class="card !p-0 overflow-hidden">
      <div class="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <label class="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Filter by Entity</label>
          <select v-model="entityType" class="input !py-1 !px-3 !w-auto !text-xs" @change="loadChanges">
            <option v-for="t in ENTITY_TYPES" :key="t" :value="t">{{ t || 'All' }}</option>
          </select>
        </div>
        <span class="text-xs font-mono text-slate-400 dark:text-slate-500">{{ changes.length }} entries</span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30">
            <tr>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">When</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Who</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Entity</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Change</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="a in changes" :key="a.id" class="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
              <td class="px-6 py-4 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">{{ when(a.created_at) }}</td>
              <td class="px-6 py-4 text-sm font-semibold text-slate-700 dark:text-slate-300">{{ a.by_user_name || 'system' }}</td>
              <td class="px-6 py-4">
                <span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[0.65rem] font-black text-slate-500 dark:text-slate-400 uppercase">
                  {{ a.entity_type }} #{{ a.entity_id }}
                </span>
              </td>
              <td class="px-6 py-4 text-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">{{ a.attribute }}</span>:
                <span class="text-slate-400 dark:text-slate-500 line-through mx-1">{{ a.old_value ?? '–' }}</span>
                <span class="text-brand-600 dark:text-brand-400 font-bold">→ {{ a.new_value ?? '–' }}</span>
              </td>
            </tr>
            <tr v-if="!changes.length">
              <td colspan="4" class="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400 italic">No changes recorded.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Emails Tab -->
    <div v-else class="card !p-0 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead class="bg-slate-50/50 dark:bg-slate-800/30">
            <tr>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">When</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Recipient</th>
              <th class="px-6 py-3 text-[0.65rem] font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider">Subject</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            <tr v-for="e in emails" :key="e.id" class="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
              <td class="px-6 py-4 text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">{{ when(e.created_at) }}</td>
              <td class="px-6 py-4">
                <div class="text-sm font-bold text-slate-700 dark:text-slate-300">{{ e.user_name || '–' }}</div>
                <div class="text-xs text-slate-400 dark:text-slate-500">{{ e.email }}</div>
              </td>
              <td class="px-6 py-4 text-sm font-medium text-slate-600 dark:text-slate-400">{{ e.subject }}</td>
            </tr>
            <tr v-if="!emails.length">
              <td colspan="3" class="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400 italic">No emails sent yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
