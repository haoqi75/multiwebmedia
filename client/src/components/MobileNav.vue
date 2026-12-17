<script setup lang="ts">
import { theme, toggleTheme } from '../theme';

defineProps<{
  admin?: boolean;
  loading?: boolean;
}>();

defineEmits<{
  (e: 'refresh'): void;
  (e: 'logout'): void;
}>();

const pathname = window.location.pathname;
const isAdmin = pathname.startsWith('/admin');
const isAbout = pathname.startsWith('/about');
const isPlayer = !isAdmin && !isAbout;
</script>

<template>
  <nav class="mobile-nav" aria-label="底部导航">
    <a class="mobile-nav__item" :class="{ 'is-active': isPlayer }" href="/">
      <i class="fa-solid fa-play"></i>
      <span>播放器</span>
    </a>
    <a class="mobile-nav__item" :class="{ 'is-active': isAdmin }" href="/admin">
      <i class="fa-solid fa-sliders"></i>
      <span>后台</span>
    </a>
    <a class="mobile-nav__item" :class="{ 'is-active': isAbout }" href="/about">
      <i class="fa-solid fa-circle-info"></i>
      <span>关于</span>
    </a>
    <template v-if="admin">
      <button class="mobile-nav__item" type="button" :disabled="loading" @click="$emit('refresh')">
        <i class="fa-solid fa-rotate" :class="{ 'fa-spin': loading }"></i>
        <span>刷新</span>
      </button>
      <button class="mobile-nav__item mobile-nav__item--danger" type="button" @click="$emit('logout')">
        <i class="fa-solid fa-right-from-bracket"></i>
        <span>退出</span>
      </button>
    </template>
    <button
      class="mobile-nav__item"
      type="button"
      :aria-label="theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'"
      @click="toggleTheme"
    >
      <i :class="theme === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon'"></i>
      <span>主题</span>
    </button>
  </nav>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.mobile-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 200;
  display: none;
  align-items: stretch;
  gap: 3px;
  padding: 8px 10px calc(8px + env(safe-area-inset-bottom));
  border-top: 1px solid $border-subtle;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.03)),
    var(--mwm-bg-panel);
  box-shadow:
    0 -12px 32px rgba(2, 6, 23, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;

  &__item {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 7px 2px;
    border-radius: 14px;
    border: 1px solid transparent;
    color: $text-muted;
    text-decoration: none;
    font-size: 10px;
    line-height: 1.2;
    transition:
      color 0.16s ease,
      background 0.16s ease,
      border-color 0.16s ease,
      transform 0.16s $ease-ios;

    i {
      font-size: 16px;
    }

    span {
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &:hover:not(:disabled) {
      color: $text-primary;
    }

    &:active:not(:disabled) {
      transform: scale(0.94);
    }

    &:disabled {
      opacity: 0.5;
    }

    &.is-active {
      color: $accent-strong;
      border-color: rgba(168, 199, 250, 0.32);
      background: rgba(168, 199, 250, 0.14);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18);
    }

    &--danger {
      color: $danger;

      &:hover:not(:disabled) {
        color: $danger;
      }
    }
  }
}

@media (max-width: 768px) {
  .mobile-nav {
    display: flex;
  }
}
</style>
