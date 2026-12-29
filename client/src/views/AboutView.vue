<script setup lang="ts">
import { computed } from 'vue';
import MarkdownIt from 'markdown-it';
import BrandMark from '../components/BrandMark.vue';
import LanguageToggle from '../components/LanguageToggle.vue';
import MobileNav from '../components/MobileNav.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { locale, t } from '../lang';

const md = new MarkdownIt({
  html: true,
  linkify: true,
  breaks: false,
});

// README 中的本地资源引用在应用内需要映射到由 public/ 提供的路径。
function resolveAsset(src: string): string {
  if (src === 'images/README-logo.jpg') return '/README-logo.jpg';
  if (src.startsWith('public/')) return `/${src.slice('public/'.length)}`;
  if (src.startsWith('images/')) return `/images/${src.slice('images/'.length)}`;
  return src;
}

const readmeHtml = computed(() => {
  const source = locale.value === 'zh-CN' ? __APP_README_ZH__ : __APP_README__;
  const rendered = md.render(source);
  return rendered.replace(
    /(<img\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi,
    (_match, prefix: string, quote: string, src: string) => `${prefix}${quote}${resolveAsset(src)}${quote}`,
  );
});
</script>

<template>
  <div class="about">
    <header class="topbar">
      <div class="brand">
        <BrandMark />
        <div>
          <h1>{{ t('nav.about') }} · MultiWebMedia</h1>
          <p>{{ t('tagline') }}</p>
        </div>
      </div>
      <div class="topbar__actions">
        <LanguageToggle />
        <ThemeToggle />
        <a class="glass-btn glass-btn--accent" href="/">
          <i class="fa-solid fa-play"></i>
          <span>{{ t('backToPlayer') }}</span>
        </a>
      </div>
    </header>

    <article class="readme" v-html="readmeHtml"></article>

    <MobileNav />
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.about {
  max-width: 1280px;
  margin: 0 auto;
  padding: 24px clamp(16px, 3vw, 36px) 40px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;

  &__actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 14px;

  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 650;
  }

  p {
    margin: 2px 0 0;
    color: $text-muted;
    font-size: 13px;
  }
}

.glass-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 14px;
  border-radius: $radius-pill;
  font-size: 13px;
  color: $text-primary;
  text-decoration: none;
  border: 1px solid $border-subtle;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.06)),
    rgba(255, 255, 255, 0.05);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  transition:
    transform 0.18s $ease-ios,
    background 0.18s ease,
    border-color 0.18s ease;

  &:hover {
    border-color: $border-strong;
    background: rgba(255, 255, 255, 0.16);
    transform: translateY(-1px);
  }

  &--accent {
    color: $md-on-primary;
    border-color: rgba(255, 255, 255, 0.45);
    background:
      linear-gradient(160deg, rgba(255, 255, 255, 0.5), transparent 48%),
      linear-gradient(135deg, $accent-strong, $accent);
    box-shadow:
      0 8px 20px rgba(168, 199, 250, 0.3),
      inset 0 1px 0 rgba(255, 255, 255, 0.6);
  }
}

.readme {
  position: relative;
  padding: clamp(22px, 3vw, 36px);
  border: 1px solid $border-subtle;
  border-radius: $radius-lg;
  background:
    $glass-highlight,
    $bg-panel;
  box-shadow: $glass-shadow;
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  color: $text-primary;
  font-size: 14px;
  line-height: 1.75;
  overflow-wrap: break-word;

  :deep(*) {
    box-sizing: border-box;
  }

  :deep(h1),
  :deep(h2),
  :deep(h3),
  :deep(h4) {
    color: $text-primary;
    line-height: 1.3;
    margin: 1.4em 0 0.6em;

    &:first-child {
      margin-top: 0;
    }
  }

  :deep(h1) {
    font-size: 1.9em;
    font-weight: 700;
  }

  :deep(h2) {
    font-size: 1.45em;
    font-weight: 650;
    padding-bottom: 0.35em;
    border-bottom: 1px solid $border-subtle;
  }

  :deep(h3) {
    font-size: 1.2em;
    font-weight: 600;
  }

  :deep(p) {
    margin: 0.8em 0;
  }

  :deep(a) {
    color: $accent-strong;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }

  :deep(ul),
  :deep(ol) {
    margin: 0.7em 0;
    padding-left: 1.6em;
  }

  :deep(li) {
    margin: 0.25em 0;
  }

  :deep(blockquote) {
    margin: 1em 0;
    padding: 0.6em 1em;
    border-left: 3px solid $accent;
    background: rgba(168, 199, 250, 0.08);
    border-radius: 0 12px 12px 0;
    color: $text-muted;

    p {
      margin: 0.3em 0;
    }
  }

  :deep(code) {
    font-family: 'JetBrains Mono', 'SFMono-Regular', 'Cascadia Code', monospace;
    font-size: 0.86em;
    padding: 0.12em 0.4em;
    border-radius: 6px;
    color: $accent-warm;
    background: $chip-bg;
    border: 1px solid $border-subtle;
  }

  :deep(pre) {
    margin: 1em 0;
    padding: 14px 16px;
    overflow: auto;
    border-radius: 14px;
    border: 1px solid $border-subtle;
    background: rgba(4, 8, 16, 0.55);
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.3);

    code {
      padding: 0;
      border: none;
      background: transparent;
      color: #d7e3ff;
      font-size: 0.85em;
      line-height: 1.6;
    }
  }

  :deep(hr) {
    border: none;
    border-top: 1px solid $border-subtle;
    margin: 1.6em 0;
  }

  :deep(table) {
    width: 100%;
    margin: 1.2em 0;
    border-collapse: collapse;
    font-size: 0.95em;

    th,
    td {
      padding: 8px 12px;
      border: 1px solid $border-subtle;
      text-align: center;
    }

    th {
      background: rgba(168, 199, 250, 0.1);
      color: $text-primary;
    }

    img {
      display: inline-block;
      max-width: 100%;
    }
  }

  :deep(img) {
    max-width: 100%;
    height: auto;
  }
}
</style>
