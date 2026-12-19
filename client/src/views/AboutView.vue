<script setup lang="ts">
import BrandMark from '../components/BrandMark.vue';
import MobileNav from '../components/MobileNav.vue';
import ThemeToggle from '../components/ThemeToggle.vue';

const version = __APP_VERSION__;
const repoUrl = 'https://github.com/haoqi75/multiwebmedia';

const features = [
  {
    icon: 'fa-solid fa-photo-film',
    title: '视频与音频播放',
    desc: '支持网络媒体地址与本地文件播放，提供进度拖动、音量、倍速、全屏与播放列表。',
  },
  {
    icon: 'fa-solid fa-cloud-arrow-down',
    title: '网络流代理',
    desc: '后端代理远程媒体并透传 Range 请求，改善跨域限制与拖动体验。',
  },
  {
    icon: 'fa-solid fa-database',
    title: 'SQL 媒体库',
    desc: '使用 SQLite 保存媒体库、播放历史、管理员会话与站点设置。',
  },
  {
    icon: 'fa-solid fa-sliders',
    title: '后台管理',
    desc: '登录后管理媒体条目、查看播放统计与记录，并控制登录页插画开关。',
  },
  {
    icon: 'fa-solid fa-moon',
    title: '浅色 / 深色主题',
    desc: 'iOS 透明玻璃质感结合 Material 风格 Token，主题偏好本地持久化。',
  },
  {
    icon: 'fa-solid fa-wand-magic-sparkles',
    title: '娘化启动动画',
    desc: '首次进入页面时展示基于 Init.png 的启动加载动画，支持减少动效偏好。',
  },
];

const techStack = [
  { icon: 'fa-brands fa-vuejs', name: 'Vue 3', color: '#42b883' },
  { icon: 'fa-solid fa-bolt', name: 'Vite', color: '#646cff' },
  { icon: 'fa-brands fa-js', name: 'TypeScript', color: '#3178c6' },
  { icon: 'fa-brands fa-sass', name: 'SCSS', color: '#cc6699' },
  { icon: 'fa-solid fa-mug-hot', name: 'Bun', color: '#f9f1e1' },
  { icon: 'fa-solid fa-flask', name: 'Gulp', color: '#cf4647' },
  { icon: 'fa-solid fa-database', name: 'node:sqlite', color: '#4f8cc9' },
  { icon: 'fa-solid fa-icons', name: 'FontAwesome', color: '#528dd7' },
];

const runModes = [
  { icon: 'fa-solid fa-code', label: '开发调试', cmd: 'bun run dev' },
  { icon: 'fa-solid fa-folder-tree', label: 'Standalone 构建', cmd: 'bun run build' },
  { icon: 'fa-solid fa-box-archive', label: '单文件构建', cmd: 'bun run build:onefile' },
  { icon: 'fa-solid fa-play', label: '生产运行', cmd: 'bun dist/server.js' },
];
</script>

<template>
  <div class="about">
    <header class="topbar">
      <div class="brand">
        <BrandMark />
        <div>
          <h1>关于 MultiWebMedia</h1>
          <p>网络多功能播放器</p>
        </div>
      </div>
      <div class="topbar__actions">
        <ThemeToggle />
        <a class="glass-btn glass-btn--accent" href="/">
          <i class="fa-solid fa-play"></i>
          <span>返回播放器</span>
        </a>
      </div>
    </header>

    <section class="panel hero">
      <div class="hero__copy">
        <span class="version-pill">
          <i class="fa-solid fa-code-branch"></i>
          v{{ version }}
        </span>
        <h2>一站式网页媒体播放器</h2>
        <p>
          MultiWebMedia 支持播放网络地址与本地音视频文件，内置 SQL 媒体库、后台管理、会话登录、
          浅深主题与启动加载动画，可构建为独立目录或单文件版本运行。
        </p>
        <div class="hero__links">
          <a class="glass-btn glass-btn--accent" href="/">
            <i class="fa-solid fa-circle-play"></i>
            <span>打开播放器</span>
          </a>
          <a class="glass-btn" href="/admin">
            <i class="fa-solid fa-sliders"></i>
            <span>后台管理</span>
          </a>
          <a class="glass-btn" href="/login">
            <i class="fa-solid fa-shield-halved"></i>
            <span>管理员登录</span>
          </a>
          <a class="glass-btn" :href="repoUrl" target="_blank" rel="noreferrer">
            <i class="fa-brands fa-github"></i>
            <span>GitHub 仓库</span>
          </a>
        </div>
      </div>
      <div class="hero__logo">
        <img src="/README-logo.jpg" alt="MultiWebMedia 网络多功能播放器" />
      </div>
    </section>

    <div class="cards">
      <section class="panel features-panel">
        <h2>
          <i class="fa-solid fa-star"></i>
          核心功能
        </h2>
        <ul class="feature-list">
          <li v-for="feature in features" :key="feature.title">
            <span class="feature-list__icon">
              <i :class="feature.icon"></i>
            </span>
            <div>
              <strong>{{ feature.title }}</strong>
              <p>{{ feature.desc }}</p>
            </div>
          </li>
        </ul>
      </section>

      <div class="side-stack">
        <section class="panel">
          <h2>
            <i class="fa-solid fa-layer-group"></i>
            技术栈
          </h2>
          <div class="tech-grid">
            <span v-for="tech in techStack" :key="tech.name" class="tech-chip">
              <i :class="tech.icon" :style="{ color: tech.color }"></i>
              {{ tech.name }}
            </span>
          </div>
        </section>

        <section class="panel">
          <h2>
            <i class="fa-solid fa-terminal"></i>
            构建与运行
          </h2>
          <ul class="run-list">
            <li v-for="mode in runModes" :key="mode.label">
              <span>
                <i :class="mode.icon"></i>
                {{ mode.label }}
              </span>
              <code>{{ mode.cmd }}</code>
            </li>
          </ul>
          <p class="run-note">
            <i class="fa-solid fa-circle-info"></i>
            构建产物无需安装 node_modules，可使用 Bun 或 Node（≥ 22.5）运行。
          </p>
        </section>
      </div>
    </div>

    <footer class="footer">
      <span>
        <i class="fa-solid fa-heart"></i>
        MultiWebMedia v{{ version }} · 网络多功能播放器
      </span>
      <a :href="repoUrl" target="_blank" rel="noreferrer">
        <i class="fa-brands fa-github"></i>
        github.com/haoqi75/multiwebmedia
      </a>
    </footer>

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
    letter-spacing: 0.01em;
  }

  p {
    margin: 2px 0 0;
    color: $text-muted;
    font-size: 13px;
  }
}

.panel {
  position: relative;
  padding: 20px;
  border: 1px solid $border-subtle;
  border-radius: $radius-lg;
  background:
    $glass-highlight,
    $bg-panel;
  box-shadow: $glass-shadow;
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    background: linear-gradient(130deg, rgba(255, 255, 255, 0.18), transparent 32%);
    opacity: 0.7;
  }

  > * {
    position: relative;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 14px;
    font-size: 15px;
    font-weight: 600;

    > i {
      color: $accent;
      font-size: 14px;
    }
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
    $chip-bg;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  transition:
    transform 0.18s $ease-ios,
    background 0.18s ease,
    border-color 0.18s ease;

  &:hover {
    border-color: $border-strong;
    background: $surface-soft-hover;
    transform: translateY(-1px);
  }

  &:active {
    transform: scale(0.96);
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

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: 24px;
  align-items: center;
  padding: 28px;

  &__copy {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;

    h2 {
      margin: 0;
      font-size: clamp(22px, 2.4vw, 30px);
      font-weight: 700;
      letter-spacing: 0.01em;
    }

    p {
      margin: 0;
      color: $text-muted;
      font-size: 14px;
      line-height: 1.75;
    }
  }

  &__links {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    margin-top: 4px;
  }

  &__logo {
    overflow: hidden;
    border-radius: $radius-md;
    border: 1px solid $border-subtle;
    box-shadow: 0 18px 40px rgba(2, 6, 23, 0.35);
    background: #070b12;

    img {
      display: block;
      width: 100%;
      height: auto;
    }
  }
}

.version-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-radius: $radius-pill;
  border: 1px solid rgba(168, 199, 250, 0.35);
  background: rgba(168, 199, 250, 0.12);
  color: $accent-strong;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.cards {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  gap: 18px;
  align-items: start;
}

.side-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.feature-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  li {
    display: flex;
    align-items: flex-start;
    gap: 11px;
    padding: 12px;
    border-radius: $radius-md;
    border: 1px solid $border-subtle;
    background: $surface-soft;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  }

  &__icon {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 11px;
    color: $accent-strong;
    background: rgba(168, 199, 250, 0.14);
    border: 1px solid rgba(168, 199, 250, 0.3);
    font-size: 13px;
  }

  strong {
    display: block;
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 4px;
  }

  p {
    margin: 0;
    color: $text-muted;
    font-size: 12px;
    line-height: 1.6;
  }
}

.tech-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}

.tech-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 12px;
  border-radius: $radius-pill;
  border: 1px solid $border-subtle;
  background: $surface-soft;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
  font-size: 12px;

  i {
    font-size: 13px;
  }
}

.run-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;

  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px;
    border-radius: 13px;
    border: 1px solid $border-subtle;
    background: $surface-soft;
    font-size: 12px;
    flex-wrap: wrap;

    span {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      color: $text-muted;

      i {
        color: $accent;
      }
    }

    code {
      padding: 4px 8px;
      border-radius: 8px;
      background: $input-bg;
      border: 1px solid $border-subtle;
      color: $text-primary;
      font-family: 'JetBrains Mono', 'SFMono-Regular', monospace;
      font-size: 11px;
    }
  }
}

.run-note {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 12px 0 0;
  color: $text-muted;
  font-size: 12px;
  line-height: 1.6;

  i {
    margin-top: 2px;
    color: $accent;
  }
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 4px 6px;
  color: $text-muted;
  font-size: 12px;

  span,
  a {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  a {
    color: $text-muted;
    text-decoration: none;

    &:hover {
      color: $accent-strong;
    }
  }
}

@media (max-width: 960px) {
  .hero,
  .cards {
    grid-template-columns: 1fr;
  }

  .feature-list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .topbar__actions {
    display: none;
  }

  .about {
    padding-bottom: calc(88px + env(safe-area-inset-bottom));
  }
}
</style>
