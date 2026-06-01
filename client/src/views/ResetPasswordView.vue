<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { api } from '../api';
import ThemeToggle from '../components/ThemeToggle.vue';

const route = useRoute();
const router = useRouter();
const token = String(route.query.token ?? '');
const password = ref('');
const error = ref('');
const busy = ref(false);

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    await api.resetPassword(token, password.value);
    router.push({ name: 'login', query: { reset: '1' } });
  } catch (e: any) {
    error.value = e?.message ?? 'Could not reset password.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="wrap">
    <div class="corner"><ThemeToggle /></div>
    <form class="card form rise" @submit.prevent="submit">
      <h2>Choose a new password</h2>
      <div v-if="!token" class="alert alert--error">Missing reset token.</div>
      <div v-if="error" class="alert alert--error">{{ error }}</div>
      <div class="field">
        <label>New password</label>
        <input v-model="password" class="input" type="password" minlength="6" required />
      </div>
      <button class="btn" :disabled="busy || !token">{{ busy ? 'Saving…' : 'Set password' }}</button>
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
