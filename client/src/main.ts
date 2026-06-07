import { createApp } from 'vue';
import './styles/main.css';
import App from './App.vue';
import router from './router';
import { initBranding } from './stores/branding';

initBranding();

createApp(App).use(router).mount('#app');
