<script setup lang="ts">
import { ref } from 'vue';
import PlayerView from './views/PlayerView.vue';
import AdminView from './views/AdminView.vue';
import LoginView from './views/LoginView.vue';
import AboutView from './views/AboutView.vue';
import SplashScreen from './components/SplashScreen.vue';

const pathname = window.location.pathname;
const view = pathname.startsWith('/admin')
  ? AdminView
  : pathname.startsWith('/login')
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
</script>

<template>
  <SplashScreen v-if="showSplash" @done="showSplash = false" />
  <component :is="view" />
</template>
