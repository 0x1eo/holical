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
  <div class="rise">
    <header class="head">
      <p class="kicker">Calendar feeds</p>
      <h1>Subscribe in your calendar</h1>
    </header>

    <div class="card block">
      <p class="muted">
        Add a private iCal link to Google Calendar, Outlook or Apple Calendar to see time off automatically.
      </p>
      <div class="actions">
        <button class="btn" @click="add('calendar')">+ My time off feed</button>
        <button class="btn btn--ghost" @click="add('teamview')">+ Team feed</button>
      </div>
    </div>

    <div class="card block">
      <h3>Your feeds</h3>
      <p v-if="!feeds.length" class="muted">No feeds yet.</p>
      <ul class="rows">
        <li v-for="f in feeds" :key="f.id" class="row">
          <span class="tag">{{ f.feed_type === 'teamview' ? 'Team' : 'Personal' }}</span>
          <code class="url">{{ f.url }}</code>
          <button class="btn btn--ghost sm" @click="copy(f)">{{ copied === f.id ? 'Copied!' : 'Copy' }}</button>
          <button class="del" @click="remove(f.id)" title="Delete">×</button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.kicker { text-transform: uppercase; letter-spacing: .2em; font-size: .72rem; font-weight: 700; color: var(--accent-ink); margin: 0 0 .4rem; }
.head h1 { font-size: clamp(2rem, 4vw, 2.6rem); margin-bottom: 1.5rem; }
.block { padding: 1.5rem; margin-bottom: 1.25rem; }
.block h3 { font-size: 1.2rem; margin-bottom: 1rem; }
.actions { display: flex; gap: .75rem; margin-top: 1rem; flex-wrap: wrap; }
.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: .75rem; padding: .7rem 0; border-bottom: 1px solid var(--border); }
.row:last-child { border-bottom: none; }
.url { flex: 1; font-size: .8rem; color: var(--ink-soft); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: var(--surface-2); padding: .35rem .6rem; border-radius: 8px; }
.del { width: 30px; height: 30px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); cursor: pointer; font-size: 1.2rem; color: var(--ink-mute); }
.del:hover { border-color: #d9483b; color: #d9483b; }
</style>
