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

const showSplash = ref(true);
</script>

<template>
  <SplashScreen v-if="showSplash" @done="showSplash = false" />
  <component :is="view" />
</template>
