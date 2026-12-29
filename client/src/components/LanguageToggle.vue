<script setup lang="ts">
import { computed } from 'vue';
import { LOCALE_LABELS, locale, setLocale, type Locale } from '../lang';

const other = computed<Locale>(() => (locale.value === 'zh-CN' ? 'en-US' : 'zh-CN'));
const label = computed(() => LOCALE_LABELS[other.value]);
const title = computed(() => (locale.value === 'zh-CN' ? 'Switch to English' : '切换到中文'));

function toggle() {
  setLocale(other.value);
}
</script>

<template>
  <button class="lang-toggle" type="button" :title="title" :aria-label="title" @click="toggle">
    <i class="fa-solid fa-language"></i>
    <span>{{ label }}</span>
  </button>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.lang-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 14px;
  border-radius: $radius-pill;
  font-size: 13px;
  color: $text-muted;
  border: 1px solid $border-subtle;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.06)),
    rgba(255, 255, 255, 0.05);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  cursor: pointer;
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease;

  &:hover {
    color: $text-primary;
    border-color: $border-strong;
    background: rgba(255, 255, 255, 0.16);
  }
}
</style>
