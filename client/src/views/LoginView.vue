<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { auth, login } from '../stores/auth';
import ThemeToggle from '../components/ThemeToggle.vue';

const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);

const route = useRoute();
const router = useRouter();

async function onSubmit() {
  error.value = '';
  busy.value = true;
  try {
    await login(email.value, password.value);
    const redirect = (route.query.redirect as string) || '/';
    router.push(redirect);
  } catch (e: any) {
    error.value = e?.message ?? 'Login failed.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="login">
    <aside class="hero">
      <div class="hero-top">
        <span class="brand">
          <span class="mark"></span> Holi<em>Cal</em>
        </span>
      </div>
      <div class="hero-mid rise">
        <p class="kicker">Time off, beautifully tracked</p>
        <h1>
          Book the days<br />that are<br /><span class="hl">truly yours.</span>
        </h1>
        <p class="lede">
          Annual leave, the odd free half-day, and your birthday off - counted to
          the working day, never the weekend.
        </p>
      </div>
      <div class="hero-foot">
        <span class="chip"><i class="d d1"></i> Annual leave</span>
        <span class="chip"><i class="d d2"></i> Free half-day</span>
        <span class="chip"><i class="d d3"></i> Birthday</span>
      </div>
      <div class="sun" aria-hidden="true"></div>
    </aside>

    <section class="panel">
      <div class="panel-top">
        <ThemeToggle />
      </div>

      <form class="form rise" @submit.prevent="onSubmit">
        <h2>Welcome back</h2>
        <p class="muted sub">Sign in to manage your time off.</p>

        <div v-if="error" class="alert alert--error">{{ error }}</div>

        <div class="field">
          <label for="email">Email</label>
          <input id="email" v-model="email" class="input" type="email" autocomplete="username" required />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" v-model="password" class="input" type="password" autocomplete="current-password" required />
        </div>

        <button class="btn" type="submit" :disabled="busy">
          {{ busy ? 'Signing in…' : 'Sign in' }}
        </button>

        <RouterLink class="forgot muted" :to="{ name: 'forgot' }">
          Forgot your password?
        </RouterLink>

        <template v-if="auth.oidcEnabled">
          <div class="divider"><span>or</span></div>
          <a class="btn btn--ghost sso" href="/api/auth/oidc/login">
            <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4 5 3-5 3-5-3 5-3Zm-5 5 5 3 5-3v3l-5 3-5-3v-3Z"/></svg>
            Login with authentik
          </a>
        </template>
      </form>
    </section>
  </div>
</template>

<style scoped>
.login {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
}

/* ---- hero ---- */
.hero {
  position: relative;
  overflow: hidden;
  padding: 2.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(160deg, var(--bg-tint), var(--surface-2));
  border-right: 1px solid var(--border);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 600;
}
.brand em {
  font-style: italic;
  color: var(--accent);
}
.mark {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  background: radial-gradient(circle at 32% 30%, var(--accent-soft), var(--accent) 70%);
}
.hero-mid {
  position: relative;
  z-index: 2;
  max-width: 30rem;
}
.kicker {
  text-transform: uppercase;
  letter-spacing: 0.22em;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--accent-ink);
  margin: 0 0 1rem;
}
.hero h1 {
  font-size: clamp(2.6rem, 5vw, 4rem);
  font-weight: 600;
}
.hero h1 .hl {
  font-style: italic;
  color: var(--accent);
}
.lede {
  margin-top: 1.4rem;
  color: var(--ink-soft);
  font-size: 1.05rem;
  line-height: 1.6;
  max-width: 26rem;
}
.hero-foot {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  background: color-mix(in oklab, var(--surface) 70%, transparent);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 0.4rem 0.8rem;
  font-weight: 600;
  font-size: 0.85rem;
}
.d {
  width: 0.65rem;
  height: 0.65rem;
  border-radius: 999px;
}
.d1 { background: #2563eb; }
.d2 { background: #16a34a; }
.d3 { background: #9333ea; }
.sun {
  position: absolute;
  right: -120px;
  top: -120px;
  width: 360px;
  height: 360px;
  border-radius: 999px;
  background: radial-gradient(circle at 40% 40%, var(--accent-soft), var(--accent) 60%, transparent 72%);
  opacity: 0.45;
  filter: blur(6px);
}

/* ---- panel ---- */
.panel {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}
.panel-top {
  position: absolute;
  top: 1.5rem;
  right: 1.5rem;
}
.form {
  width: min(100%, 25rem);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.form h2 {
  font-size: 2rem;
}
.sub {
  margin: -0.5rem 0 0.4rem;
}
.divider {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  color: var(--ink-mute);
  font-size: 0.82rem;
}
.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--border);
}
.sso {
  width: 100%;
}
.forgot {
  font-size: 0.85rem;
  text-align: center;
  text-decoration: none;
}
.forgot:hover {
  color: var(--accent-ink);
}

@media (max-width: 860px) {
  .login {
    grid-template-columns: 1fr;
  }
  .hero {
    display: none;
  }
}
</style>
