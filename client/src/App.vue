<script setup lang="ts">
import PlayerView from './views/PlayerView.vue';
import AdminView from './views/AdminView.vue';
import LoginView from './views/LoginView.vue';

const pathname = window.location.pathname;
const view = pathname.startsWith('/admin')
  ? AdminView
  : pathname.startsWith('/login')
    ? LoginView
    : PlayerView;
</script>

<template>
  <component :is="view" />
</template>
