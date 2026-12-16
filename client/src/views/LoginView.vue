<script setup lang="ts">
import { onMounted, ref } from 'vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { getMe, login } from '../api';

const username = ref('');
const password = ref('');
const submitting = ref(false);
const error = ref('');

function nextLocation(): string {
  const next = new URLSearchParams(window.location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return '/admin';
}

async function submit() {
  error.value = '';
  if (!username.value.trim() || !password.value) {
    error.value = '请输入用户名和密码。';
    return;
  }
  submitting.value = true;
  try {
    await login(username.value.trim(), password.value);
    window.location.href = nextLocation();
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败';
  } finally {
    submitting.value = false;
  }
}

onMounted(async () => {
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
  <div class="login-page">
    <div class="login-page__bar">
      <a class="back-link" href="/">
        <i class="fa-solid fa-arrow-left"></i>
        <span>返回播放器</span>
      </a>
      <ThemeToggle />
    </div>

    <main class="login-card">
      <div class="login-card__glow" aria-hidden="true"></div>

      <div class="brand">
        <span class="brand__mark">
          <i class="fa-solid fa-shield-halved"></i>
        </span>
        <div>
          <h1>管理员登录</h1>
          <p>MultiWebMedia 后台管理</p>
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
              autocomplete="current-password"
              placeholder="请输入密码"
            />
          </span>
        </label>

        <p v-if="error" class="login-error">
          <i class="fa-solid fa-circle-exclamation"></i>
          <span>{{ error }}</span>
        </p>

        <button class="login-btn" type="submit" :disabled="submitting">
          <i class="fa-solid" :class="submitting ? 'fa-spinner fa-spin' : 'fa-right-to-bracket'"></i>
          <span>{{ submitting ? '登录中…' : '登录' }}</span>
        </button>
      </form>

      <div class="login-hint">
        <i class="fa-solid fa-circle-info"></i>
        <span>
          会话通过 HttpOnly Cookie 保存；管理员账号由后端
          <code>ADMIN_USERNAME</code> / <code>ADMIN_PASSWORD</code> 配置。
        </span>
      </div>
    </main>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px 16px;

  &__bar {
    position: fixed;
    top: 20px;
    left: 24px;
    right: 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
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

  &__mark {
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
    border-radius: 18px;
    font-size: 20px;
    color: $md-on-primary;
    background:
      linear-gradient(160deg, rgba(255, 255, 255, 0.55), transparent 48%),
      linear-gradient(135deg, $accent-strong, $accent);
    border: 1px solid rgba(255, 255, 255, 0.45);
    box-shadow:
      0 12px 30px rgba(168, 199, 250, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.6);
  }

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
</style>
