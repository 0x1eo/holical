<script setup lang="ts">
import { onActivated, ref } from 'vue';
import { api, type Leave } from '../api';

const mine = ref<Leave[]>([]);
const toApprove = ref<Leave[]>([]);
const loading = ref(true);
const msg = ref('');

const STATUS_LABEL: Record<string, string> = {
  new: 'Pending', approved: 'Approved', rejected: 'Rejected',
  pended_revoke: 'Revoke pending', canceled: 'Cancelled',
};

async function load() {
  loading.value = true;
  const r = await api.requests();
  mine.value = r.mine;
  toApprove.value = r.toApprove;
  loading.value = false;
}

function fmt(l: Leave) {
  const s = new Date(l.date_start + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  if (l.date_start === l.date_end) return s;
  const e = new Date(l.date_end + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return `${s} → ${e}`;
}

async function act(fn: () => Promise<any>, label: string) {
  msg.value = '';
  try { await fn(); msg.value = label; await load(); }
  catch (e: any) { msg.value = e?.message ?? 'Action failed'; }
}

onActivated(load);
</script>

<template>
  <div class="rise">
    <header class="head">
      <p class="kicker">Requests</p>
      <h1>Time off requests</h1>
    </header>

    <div v-if="msg" class="alert alert--ok" style="margin-bottom:1rem">{{ msg }}</div>

    <section v-if="toApprove.length" class="card block">
      <h3>Awaiting your decision <span class="count">{{ toApprove.length }}</span></h3>
      <ul class="rows">
        <li v-for="l in toApprove" :key="l.id" class="row">
          <span class="bar" :style="{ background: l.color }"></span>
          <div class="main">
            <strong>{{ l.user_name }}</strong>
            <span class="muted">{{ l.type_name }} · {{ fmt(l) }} · {{ Number(l.working_days) }}d</span>
            <span v-if="l.note" class="muted note">“{{ l.note }}”</span>
          </div>
          <span class="badge" :class="l.status">{{ STATUS_LABEL[l.status] }}</span>
          <button class="btn sm" @click="act(() => api.approve(l.id), 'Approved')">Approve</button>
          <button class="btn btn--ghost sm" @click="act(() => api.reject(l.id), 'Rejected')">Reject</button>
        </li>
      </ul>
    </section>

    <section class="card block">
      <h3>My requests</h3>
      <p v-if="!loading && !mine.length" class="muted">No requests yet.</p>
      <ul class="rows">
        <li v-for="l in mine" :key="l.id" class="row">
          <span class="bar" :style="{ background: l.color }"></span>
          <div class="main">
            <strong>{{ l.type_name }}</strong>
            <span class="muted">{{ fmt(l) }} · {{ Number(l.working_days) }}d</span>
          </div>
          <span class="badge" :class="l.status">{{ STATUS_LABEL[l.status] }}</span>
          <button v-if="['new','approved'].includes(l.status)" class="btn btn--ghost sm"
                  @click="act(() => api.cancel(l.id), 'Cancelled')">Cancel</button>
          <button v-if="l.status === 'approved'" class="btn btn--ghost sm"
                  @click="act(() => api.revoke(l.id), 'Revoke requested')">Revoke</button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.kicker { text-transform: uppercase; letter-spacing: .2em; font-size: .72rem; font-weight: 700; color: var(--accent-ink); margin: 0 0 .4rem; }
.head h1 { font-size: clamp(2rem, 4vw, 2.6rem); margin-bottom: 1.5rem; }
.block { padding: 1.5rem; margin-bottom: 1.25rem; }
.block h3 { font-size: 1.2rem; margin-bottom: 1rem; }
.count { background: var(--accent); color: #fff8ef; border-radius: 999px; padding: 0 .5rem; font-size: .8rem; margin-left: .4rem; }
.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; gap: .8rem; padding: .8rem 0; border-bottom: 1px solid var(--border); }
.row:last-child { border-bottom: none; }
.bar { width: 4px; align-self: stretch; min-height: 34px; border-radius: 999px; }
.main { display: flex; flex-direction: column; flex: 1; gap: .1rem; }
.note { font-size: .84rem; }
.badge { font-size: .76rem; font-weight: 700; padding: .25rem .6rem; border-radius: 999px; border: 1px solid var(--border); }
.badge.new { background: color-mix(in oklab, #d99a1e 18%, var(--surface)); color: color-mix(in oklab, #d99a1e 70%, var(--ink)); }
.badge.approved { background: color-mix(in oklab, var(--teal) 16%, var(--surface)); color: color-mix(in oklab, var(--teal) 70%, var(--ink)); }
.badge.rejected, .badge.canceled { background: color-mix(in oklab, #d9483b 14%, var(--surface)); color: color-mix(in oklab, #d9483b 65%, var(--ink)); }
.badge.pended_revoke { background: color-mix(in oklab, #9333ea 16%, var(--surface)); color: color-mix(in oklab, #9333ea 70%, var(--ink)); }
@media (max-width: 640px) { .row { flex-wrap: wrap; } }
</style>
