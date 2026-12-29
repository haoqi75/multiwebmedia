<script setup lang="ts">
import { theme, toggleTheme } from '../theme';
import { t } from '../lang';
</script>

<template>
  <button
    class="theme-toggle"
    type="button"
    :aria-label="theme === 'dark' ? t('theme.toLight') : t('theme.toDark')"
    :title="theme === 'dark' ? t('theme.toLight') : t('theme.toDark')"
    @click="toggleTheme"
  >
    <i :class="theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon'"></i>
  </button>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.theme-toggle {
  width: 38px;
  height: 38px;
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  color: $text-primary;
  font-size: 14px;
  border: 1px solid $border-subtle;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.06)),
    $chip-bg;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  transition:
    transform 0.18s $ease-ios,
    background 0.18s ease,
    border-color 0.18s ease;

  &:hover {
    border-color: $border-strong;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.94);
  }
}
</style>
