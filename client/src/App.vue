<script setup lang="ts">
import { onMounted, ref } from 'vue';
import PlayerView from './views/PlayerView.vue';
import AdminView from './views/AdminView.vue';
import LoginView from './views/LoginView.vue';
import AboutView from './views/AboutView.vue';
import SplashScreen from './components/SplashScreen.vue';
import { getAuthStatus } from './api';
import { t } from './lang';

const pathname = window.location.pathname;
const isLoginPath = pathname.startsWith('/login');
const view = pathname.startsWith('/admin')
  ? AdminView
  : isLoginPath
    ? LoginView
    : pathname.startsWith('/about')
      ? AboutView
      : PlayerView;

const SPLASH_KEY = 'mwm-splash-shown';

function shouldShowSplash() {
  const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (navEntry?.type === 'reload') return true;

  try {
    if (sessionStorage.getItem(SPLASH_KEY)) return false;
    sessionStorage.setItem(SPLASH_KEY, '1');
    return true;
  } catch {
    return true;
  }
}

const showSplash = ref(shouldShowSplash());
const accessState = ref<'loading' | 'ready' | 'login'>('loading');
const nextPath = ref('');

onMounted(async () => {
  try {
    const status = await getAuthStatus();
    if (!status.initialized) {
      if (isLoginPath) {
        accessState.value = 'ready';
      } else {
        nextPath.value = pathname + window.location.search;
        accessState.value = 'login';
      }
      return;
    }
    if (!status.guestAccessEnabled && !status.authenticated && !isLoginPath) {
      nextPath.value = pathname + window.location.search;
      accessState.value = 'login';
      return;
    }
    accessState.value = 'ready';
  } catch {
    accessState.value = 'ready';
  }
});
</script>

<template>
  <SplashScreen v-if="showSplash" @done="showSplash = false" />
  <LoginView v-if="accessState === 'login'" :next="nextPath" />
  <component :is="view" v-else-if="accessState === 'ready'" />
  <div v-else class="app-loading" :aria-label="t('loading')">
    <i class="fa-solid fa-spinner fa-spin"></i>
  </div>
</template>

<style scoped>
.app-loading {
  min-height: 100vh;
  display: grid;
  place-items: center;
  color: var(--mwm-accent);
  font-size: 26px;
}
</style>
