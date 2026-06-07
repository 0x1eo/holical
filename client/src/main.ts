import { createApp } from 'vue';
import './styles/main.css';
import App from './App.vue';
import router from './router';
import { initBranding } from './stores/branding';

// Kick off the branding fetch before mount (non-blocking). The CSS defaults in
// main.css cover the first paint; this swaps in the company's colours once the
// public /api/branding response arrives.
initBranding();

createApp(App).use(router).mount('#app');
