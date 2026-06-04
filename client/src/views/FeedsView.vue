<script setup lang="ts">
import { onActivated, ref } from 'vue';
import { api, type Feed } from '../api';

const feeds = ref<Feed[]>([]);
const copied = ref<number | null>(null);

async function load() {
  feeds.value = (await api.feeds()).feeds;
}
async function add(type: 'calendar' | 'teamview') {
  await api.createFeed(type);
  await load();
}
async function remove(id: number) {
  await api.deleteFeed(id);
  await load();
}
async function copy(f: Feed) {
  await navigator.clipboard?.writeText(f.url);
  copied.value = f.id;
  setTimeout(() => (copied.value = null), 1500);
}
onActivated(load);
</script>

<template>
  <div class="space-y-8">
    <header>
      <p class="text-brand-600 font-bold uppercase tracking-widest text-xs mb-1">Calendar feeds</p>
      <h1 class="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">Subscribe in your calendar</h1>
    </header>

    <div class="card space-y-6">
      <p class="text-slate-500 dark:text-slate-400 max-w-2xl">
        Add a private iCal link to Google Calendar, Outlook or Apple Calendar to see time off automatically in your preferred calendar app.
      </p>
      <div class="flex flex-wrap gap-3">
        <button class="btn btn-primary" @click="add('calendar')">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
          My time off feed
        </button>
        <button class="btn btn-ghost" @click="add('teamview')">
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
          Team feed
        </button>
      </div>
    </div>

    <div class="card space-y-6">
      <h3 class="text-xl font-bold text-slate-900 dark:text-white">Your active feeds</h3>
      <div v-if="!feeds.length" class="py-12 text-center space-y-4">
        <div class="w-12 h-12 bg-slate-50 dark:bg-slate-900 rounded-2xl flex items-center justify-center mx-auto text-slate-300 dark:text-slate-700">
          <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        </div>
        <p class="text-sm text-slate-500 dark:text-slate-400">No feeds yet.</p>
      </div>
      
      <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="f in feeds" :key="f.id" class="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-4 group">
          <span class="text-[0.65rem] font-black px-1.5 py-0.5 rounded uppercase self-start sm:self-auto" :class="f.feed_type === 'teamview' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' : 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400'">
            {{ f.feed_type === 'teamview' ? 'Team' : 'Personal' }}
          </span>
          <code class="flex-grow min-w-0 bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 rounded-lg text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
            {{ f.url }}
          </code>
          <div class="flex items-center gap-2">
            <button class="btn btn-ghost !py-1.5 !px-3 !text-xs font-bold uppercase tracking-widest" @click="copy(f)">
              {{ copied === f.id ? 'Copied!' : 'Copy' }}
            </button>
            <button class="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100" @click="remove(f.id)" title="Delete">
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
