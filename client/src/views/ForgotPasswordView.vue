<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api } from '../api';
import ThemeToggle from '../components/ThemeToggle.vue';

const email = ref('');
const sent = ref(false);
const busy = ref(false);

async function submit() {
  busy.value = true;
  try {
    await api.forgotPassword(email.value);
    sent.value = true;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="wrap">
    <div class="corner"><ThemeToggle /></div>
    <form class="card form rise" @submit.prevent="submit">
      <h2>Reset your password</h2>
      <p class="muted" v-if="!sent">Enter your email and we'll send a reset link.</p>
      <div v-if="sent" class="alert alert--ok">
        If that email exists, a reset link is on its way.
      </div>
      <template v-if="!sent">
        <div class="field">
          <label>Email</label>
          <input v-model="email" class="input" type="email" required />
        </div>
        <button class="btn" :disabled="busy">{{ busy ? 'Sending…' : 'Send reset link' }}</button>
      </template>
      <RouterLink class="muted back" :to="{ name: 'login' }">← Back to sign in</RouterLink>
    </form>
  </div>
</template>

<style scoped>
.wrap { min-height: 100vh; display: grid; place-items: center; padding: 2rem; }
.corner { position: fixed; top: 1.5rem; right: 1.5rem; }
.form { width: min(100%, 25rem); padding: 2rem; display: flex; flex-direction: column; gap: 1rem; }
.form h2 { font-size: 1.8rem; }
.back { text-align: center; text-decoration: none; font-size: 0.9rem; }
</style>
