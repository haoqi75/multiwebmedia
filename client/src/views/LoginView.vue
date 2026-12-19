<script setup lang="ts">
import { onMounted, ref } from 'vue';
import BrandMark from '../components/BrandMark.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import {
  ApiError,
  fetchPublicSettings,
  getAuthStatus,
  getMe,
  login,
  setupAdmin,
} from '../api';

const props = defineProps<{
  next?: string;
}>();

const username = ref('');
const password = ref('');
const confirmPassword = ref('');
const initialized = ref(true);
const checking = ref(true);
const submitting = ref(false);
const error = ref('');
const showHero = ref(true);

function nextLocation(): string {
  const next = props.next ?? new URLSearchParams(window.location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return '/admin';
}

async function submit() {
  error.value = '';
  const cleanUsername = username.value.trim();
  if (!cleanUsername || !password.value) {
    error.value = '请输入用户名和密码。';
    return;
  }
  if (!initialized.value) {
    if (password.value.length < 4) {
      error.value = '密码至少需要 4 位。';
      return;
    }
    if (password.value !== confirmPassword.value) {
      error.value = '两次输入的密码不一致。';
      return;
    }
  }
  submitting.value = true;
  try {
    if (initialized.value) {
      await login(cleanUsername, password.value);
    } else {
      await setupAdmin(cleanUsername, password.value);
    }
    window.location.href = nextLocation();
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      initialized.value = err.message.includes('尚未初始化') ? false : true;
    }
    error.value = err instanceof Error ? err.message : initialized.value ? '登录失败' : '初始化失败';
  } finally {
    submitting.value = false;
  }
}

onMounted(async () => {
  void fetchPublicSettings()
    .then((settings) => {
      showHero.value = settings.loginGirlEnabled;
    })
    .catch(() => undefined);

  try {
    const status = await getAuthStatus();
    initialized.value = status.initialized;
  } catch (err) {
    error.value = err instanceof Error ? err.message : '无法获取初始化状态。';
  } finally {
    checking.value = false;
  }

  if (!initialized.value) return;
  try {
    const session = await getMe();
    if (session.authenticated) {
      window.location.href = nextLocation();
    }
  } catch {
    // Not logged in; stay on the login form.
  }
});
</script>

<template>
  <div class="login-page" :class="{ 'no-hero': !showHero }">
    <div class="login-page__bar">
      <a class="back-link" href="/">
        <i class="fa-solid fa-arrow-left"></i>
        <span>返回播放器</span>
      </a>
      <ThemeToggle />
    </div>

    <section v-if="showHero" class="login-hero" aria-hidden="true">
      <img src="/girl.jpg" alt="" />
      <div class="login-hero__shade"></div>
      <div class="login-hero__content">
        <span class="hero-pill">
          <i class="fa-solid fa-circle-play"></i>
          MultiWebMedia
        </span>
        <h2>随时播放你的网络媒体</h2>
        <p>视频与音频、本地文件、网络流代理与 SQL 媒体库，一站搞定。</p>
        <div class="hero-tags">
          <span><i class="fa-solid fa-film"></i> 视频</span>
          <span><i class="fa-solid fa-music"></i> 音频</span>
          <span><i class="fa-solid fa-globe"></i> 网络流</span>
          <span><i class="fa-solid fa-database"></i> 媒体库</span>
        </div>
      </div>
    </section>

    <div class="login-panel">
      <main class="login-card">
        <div class="login-card__glow" aria-hidden="true"></div>

        <div class="brand">
          <BrandMark />
          <div>
            <h1>{{ initialized ? '管理员登录' : '初始化管理员' }}</h1>
            <p>{{ initialized ? 'MultiWebMedia 后台管理' : '首次使用请设置管理员账号' }}</p>
          </div>
        </div>

        <form class="login-form" @submit.prevent="submit">
          <label class="field">
            <span class="field__label">用户名</span>
            <span class="field__control">
              <i class="fa-solid fa-user"></i>
              <input
                v-model="username"
                type="text"
                name="username"
                autocomplete="username"
                placeholder="请输入用户名"
                autofocus
              />
            </span>
          </label>

          <label class="field">
            <span class="field__label">密码</span>
            <span class="field__control">
              <i class="fa-solid fa-lock"></i>
              <input
                v-model="password"
                type="password"
                name="password"
                :autocomplete="initialized ? 'current-password' : 'new-password'"
                :placeholder="initialized ? '请输入密码' : '请设置密码（至少 4 位）'"
              />
            </span>
          </label>

          <label v-if="!initialized" class="field">
            <span class="field__label">确认密码</span>
            <span class="field__control">
              <i class="fa-solid fa-lock"></i>
              <input
                v-model="confirmPassword"
                type="password"
                name="confirmPassword"
                autocomplete="new-password"
                placeholder="请再次输入密码"
              />
            </span>
          </label>

          <p v-if="error" class="login-error">
            <i class="fa-solid fa-circle-exclamation"></i>
            <span>{{ error }}</span>
          </p>

          <button class="login-btn" type="submit" :disabled="submitting || checking">
            <i
              class="fa-solid"
              :class="submitting ? 'fa-spinner fa-spin' : initialized ? 'fa-right-to-bracket' : 'fa-user-plus'"
            ></i>
            <span v-if="checking">检查中…</span>
            <span v-else-if="submitting">{{ initialized ? '登录中…' : '初始化中…' }}</span>
            <span v-else>{{ initialized ? '登录' : '初始化并登录' }}</span>
          </button>
        </form>

        <div class="login-hint">
          <i class="fa-solid fa-circle-info"></i>
          <span v-if="initialized">
            会话通过 HttpOnly Cookie 保存；管理员账号与密码保存在 SQLite 数据库中，可在后台管理页面修改。
          </span>
          <span v-else>
            首次使用需要初始化管理员账号；用户名与密码将加密保存到 SQLite 数据库中，无需配置环境变量。
          </span>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.login-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(440px, 0.95fr);
  align-items: stretch;

  &__bar {
    position: fixed;
    top: 20px;
    left: 24px;
    right: 24px;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    pointer-events: none;

    > * {
      pointer-events: auto;
    }
  }

  &.no-hero {
    grid-template-columns: 1fr;
    background:
      radial-gradient(60% 55% at 12% 8%, rgba(168, 199, 250, 0.26), transparent 62%),
      radial-gradient(50% 50% at 92% 18%, rgba(255, 181, 154, 0.2), transparent 60%),
      radial-gradient(55% 55% at 55% 105%, rgba(126, 226, 168, 0.14), transparent 62%);

    .login-panel {
      min-height: 100vh;
    }
  }
}

.login-hero {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  background: #070b12;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
    object-position: center 26%;
  }

  &__shade {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, rgba(4, 8, 16, 0.08) 0%, rgba(4, 8, 16, 0.12) 62%, rgba(7, 11, 18, 0.72) 100%),
      linear-gradient(180deg, rgba(4, 8, 16, 0.35) 0%, transparent 24%, transparent 58%, rgba(4, 8, 16, 0.88) 100%);
    pointer-events: none;
  }

  &__content {
    position: absolute;
    left: clamp(24px, 4vw, 56px);
    right: clamp(24px, 4vw, 56px);
    bottom: clamp(34px, 6vh, 64px);
    max-width: 480px;
    color: #f4f7ff;

    h2 {
      margin: 14px 0 8px;
      font-size: clamp(24px, 2.6vw, 34px);
      line-height: 1.25;
      font-weight: 700;
      letter-spacing: 0.01em;
      text-shadow: 0 6px 24px rgba(2, 6, 23, 0.55);
    }

    p {
      margin: 0 0 18px;
      color: rgba(226, 232, 248, 0.82);
      font-size: 14px;
      line-height: 1.65;
      text-shadow: 0 2px 12px rgba(2, 6, 23, 0.5);
    }
  }
}

.hero-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: $radius-pill;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;

  i {
    color: #a8c7fa;
  }
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: $radius-pill;
    border: 1px solid rgba(255, 255, 255, 0.18);
    background: rgba(8, 13, 24, 0.42);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    font-size: 12px;
    color: rgba(241, 245, 255, 0.9);

    i {
      color: #a8c7fa;
      font-size: 11px;
    }
  }
}

.login-panel {
  display: grid;
  place-items: center;
  padding: 92px 32px 44px;
  min-width: 0;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border-radius: $radius-pill;
  border: 1px solid $border-subtle;
  background: $chip-bg;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  color: $text-muted;
  font-size: 13px;
  text-decoration: none;
  transition:
    color 0.18s ease,
    border-color 0.18s ease,
    background 0.18s ease;

  &:hover {
    color: $text-primary;
    border-color: $border-strong;
    background: $surface-soft-hover;
  }
}

.login-card {
  position: relative;
  width: min(430px, 100%);
  padding: 34px 30px 26px;
  border-radius: $radius-lg;
  border: 1px solid $border-subtle;
  background:
    $glass-highlight,
    $bg-panel;
  box-shadow: $glass-shadow;
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  overflow: hidden;

  &__glow {
    position: absolute;
    top: -90px;
    right: -70px;
    width: 230px;
    height: 230px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(168, 199, 250, 0.45), transparent 68%);
    pointer-events: none;
  }
}

.brand {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 26px;

  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 650;
  }

  p {
    margin: 3px 0 0;
    color: $text-muted;
    font-size: 13px;
  }
}

.login-form {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 7px;

  &__label {
    font-size: 12px;
    color: $text-muted;
  }

  &__control {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    border-radius: 15px;
    border: 1px solid $border-subtle;
    background: $input-bg;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.12);
    transition:
      border-color 0.18s ease,
      background 0.18s ease;

    i {
      color: $text-muted;
      font-size: 13px;
    }

    &:focus-within {
      border-color: rgba(168, 199, 250, 0.75);
      background: $input-bg-focus;
    }

    input {
      flex: 1;
      min-width: 0;
      padding: 12px 0;
      border: none;
      background: transparent;
      outline: none;
      color: $text-primary;
      font-size: 14px;

      &::placeholder {
        color: $text-muted;
        opacity: 0.65;
      }
    }
  }
}

.login-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 12px;
  border-radius: 13px;
  font-size: 12px;
  color: $error-text;
  background: $error-surface;
  border: 1px solid $error-border;
}

.login-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 15px;
  font-size: 14px;
  font-weight: 600;
  color: $md-on-primary;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.5), transparent 48%),
    linear-gradient(135deg, $accent-strong, $accent);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow:
    0 10px 24px rgba(168, 199, 250, 0.3),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  transition:
    transform 0.18s $ease-ios,
    filter 0.15s ease;

  &:hover:not(:disabled) {
    filter: brightness(1.06);
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
}

.login-hint {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid $border-subtle;
  color: $text-muted;
  font-size: 12px;
  line-height: 1.6;

  i {
    margin-top: 2px;
    color: $accent;
  }

  code {
    font-family: 'JetBrains Mono', 'SFMono-Regular', monospace;
    font-size: 11px;
    padding: 1px 5px;
    border-radius: 6px;
    background: $chip-bg;
    border: 1px solid $border-subtle;
  }
}

@media (max-width: 900px) {
  .login-page {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }

  .login-hero {
    min-height: 250px;
    max-height: 290px;

    img {
      object-position: center 22%;
    }

    &__shade {
      background: linear-gradient(
        180deg,
        rgba(4, 8, 16, 0.35) 0%,
        rgba(4, 8, 16, 0.05) 34%,
        rgba(7, 11, 18, 0.55) 76%,
        var(--mwm-bg-deep) 100%
      );
    }

    &__content {
      display: none;
    }
  }

  .login-panel {
    place-items: start center;
    padding: 0 16px 36px;
    margin-top: -28px;
    position: relative;
    z-index: 1;
  }

  .login-page.no-hero .login-panel {
    place-items: center;
    margin-top: 0;
    padding: 92px 16px 36px;
  }
}

@media (max-width: 480px) {
  .login-hero {
    min-height: 210px;
    max-height: 220px;
  }

  .login-card {
    padding: 26px 20px 22px;
  }
}
</style>
