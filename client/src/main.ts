import { createApp } from 'vue';
import '@fortawesome/fontawesome-free/css/all.min.css';
import App from './App.vue';
import { initTheme } from './theme';
import './lang';
import './styles/main.scss';

initTheme();
createApp(App).mount('#app');
