<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <div class="nf rise">
    <p class="big">404</p>
    <h1>This day’s not on the calendar.</h1>
    <p class="muted">The page you’re looking for doesn’t exist.</p>
    <RouterLink class="btn" :to="{ name: 'dashboard' }">Back to dashboard</RouterLink>
  </div>
</template>

<style scoped>
.nf {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 0.8rem;
}
.big {
  font-family: var(--font-display);
  font-size: clamp(5rem, 18vw, 11rem);
  font-weight: 600;
  line-height: 0.9;
  color: var(--accent);
  margin: 0;
}
.nf h1 {
  font-size: clamp(1.6rem, 4vw, 2.4rem);
}
.nf .btn {
  margin-top: 0.8rem;
}
</style>
