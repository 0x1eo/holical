import { reactive } from 'vue';
import { api, ApiError, type User } from '../api';

interface AuthState {
  user: User | null;
  ready: boolean;
  oidcEnabled: boolean;
}

export const auth = reactive<AuthState>({
  user: null,
  ready: false,
  oidcEnabled: false,
});

export async function bootstrapAuth() {
  try {
    const cfg = await api.authConfig();
    auth.oidcEnabled = cfg.oidcEnabled;
  } catch {
    /* ignore */
  }
  try {
    const { user } = await api.me();
    auth.user = user;
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 401)) console.error(err);
    auth.user = null;
  } finally {
    auth.ready = true;
  }
}

export async function login(email: string, password: string) {
  const { user } = await api.login(email, password);
  auth.user = user;
}

export async function logout() {
  await api.logout();
  auth.user = null;
}
