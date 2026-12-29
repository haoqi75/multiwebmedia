<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import BrandMark from '../components/BrandMark.vue';
import LanguageToggle from '../components/LanguageToggle.vue';
import MobileNav from '../components/MobileNav.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { t } from '../lang';
import {
  ApiError,
  clearPlayHistory,
  createMedia,
  deleteMedia,
  fetchSettings,
  fetchStats,
  getMe,
  listHistory,
  listMedia,
  logout,
  updateCredentials,
  updateMedia,
  updateSettings,
  type HistoryEntry,
  type LibraryMedia,
  type Stats,
} from '../api';
import { normalizeMediaUrl, type MediaKind } from '../types';

const media = ref<LibraryMedia[]>([]);
const history = ref<HistoryEntry[]>([]);
const stats = ref<Stats>({ mediaTotal: 0, videoCount: 0, audioCount: 0, historyCount: 0 });

const loading = ref(false);
const saving = ref(false);
const error = ref('');
const notice = ref('');
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
const authChecked = ref(false);
const authUser = ref('');
const loginGirlEnabled = ref(true);
const guestAccessEnabled = ref(true);
const settingsSaving = ref(false);
const guestAccessSaving = ref(false);
const credentialUsername = ref('');
const credentialPassword = ref('');
const credentialConfirm = ref('');
const credentialSaving = ref(false);

function redirectToLogin() {
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.href = `/login?next=${next}`;
}

function handleError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    redirectToLogin();
    return;
  }
  showError(err);
}

const editingId = ref<number | null>(null);
const title = ref('');
const url = ref('');
const kind = ref<MediaKind>('video');

function flash(message: string) {
  notice.value = message;
  error.value = '';
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = '';
  }, 3000);
}

function showError(err: unknown) {
  error.value = err instanceof Error ? err.message : t('admin.opFailed');
  notice.value = '';
}

async function refreshAll() {
  loading.value = true;
  try {
    const [mediaItems, historyItems, statsData, settingsData] = await Promise.all([
      listMedia(),
      listHistory(100),
      fetchStats(),
      fetchSettings(),
    ]);
    media.value = mediaItems;
    history.value = historyItems;
    stats.value = statsData;
    loginGirlEnabled.value = settingsData.loginGirlEnabled;
    guestAccessEnabled.value = settingsData.guestAccessEnabled;
    error.value = '';
  } catch (err) {
    handleError(err);
  } finally {
    loading.value = false;
  }
}

async function ensureAuth() {
  try {
    const session = await getMe();
    authUser.value = session.username;
    credentialUsername.value = session.username;
    authChecked.value = true;
    await refreshAll();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirectToLogin();
      return;
    }
    authChecked.value = true;
    showError(err);
  }
}

async function doLogout() {
  try {
    await logout();
  } catch {
    // Clear local view state regardless; cookie is cleared server-side.
  }
  window.location.href = '/login';
}

function resetForm() {
  editingId.value = null;
  title.value = '';
  url.value = '';
  kind.value = 'video';
}

function startEdit(item: LibraryMedia) {
  editingId.value = item.id;
  title.value = item.title;
  url.value = item.url;
  kind.value = item.kind;
  flash(t('admin.editing', { id: item.id }));
}

async function submitForm() {
  error.value = '';
  const normalized = normalizeMediaUrl(url.value);
  if (!normalized) {
    error.value = t('admin.invalidUrl');
    return;
  }
  const cleanTitle = title.value.trim();
  if (!cleanTitle) {
    error.value = t('admin.enterTitle');
    return;
  }

  saving.value = true;
  try {
    const payload = { title: cleanTitle, url: normalized, kind: kind.value };
    if (editingId.value === null) {
      await createMedia(payload);
      flash(t('admin.mediaAdded'));
    } else {
      await updateMedia(editingId.value, payload);
      flash(t('admin.mediaUpdated'));
    }
    resetForm();
    await refreshAll();
  } catch (err) {
    handleError(err);
  } finally {
    saving.value = false;
  }
}

async function removeItem(item: LibraryMedia) {
  if (!window.confirm(t('admin.confirmDelete', { title: item.title }))) return;
  try {
    await deleteMedia(item.id);
    if (editingId.value === item.id) resetForm();
    flash(t('admin.mediaDeleted'));
    await refreshAll();
  } catch (err) {
    handleError(err);
  }
}

async function toggleLoginGirl() {
  if (settingsSaving.value) return;
  const next = !loginGirlEnabled.value;
  settingsSaving.value = true;
  try {
    const updated = await updateSettings({ loginGirlEnabled: next });
    loginGirlEnabled.value = updated.loginGirlEnabled;
    flash(updated.loginGirlEnabled ? t('admin.girlOn') : t('admin.girlOff'));
  } catch (err) {
    handleError(err);
  } finally {
    settingsSaving.value = false;
  }
}

async function toggleGuestAccess() {
  if (guestAccessSaving.value) return;
  const next = !guestAccessEnabled.value;
  guestAccessSaving.value = true;
  try {
    const updated = await updateSettings({ guestAccessEnabled: next });
    guestAccessEnabled.value = updated.guestAccessEnabled;
    flash(updated.guestAccessEnabled ? t('admin.guestOn') : t('admin.guestOff'));
  } catch (err) {
    handleError(err);
  } finally {
    guestAccessSaving.value = false;
  }
}

async function submitCredentials() {
  error.value = '';
  const cleanUsername = credentialUsername.value.trim();
  if (!cleanUsername) {
    error.value = t('admin.enterUsername');
    return;
  }
  const newPassword = credentialPassword.value;
  if (newPassword) {
    if (newPassword.length < 4) {
      error.value = t('admin.passwordMin');
      return;
    }
    if (newPassword !== credentialConfirm.value) {
      error.value = t('admin.passwordMismatch');
      return;
    }
  }
  credentialSaving.value = true;
  try {
    const updated = await updateCredentials({
      username: cleanUsername,
      ...(newPassword ? { newPassword } : {}),
    });
    authUser.value = updated.username;
    credentialUsername.value = updated.username;
    credentialPassword.value = '';
    credentialConfirm.value = '';
    flash(newPassword ? t('admin.credentialsUpdated') : t('admin.usernameUpdated'));
  } catch (err) {
    handleError(err);
  } finally {
    credentialSaving.value = false;
  }
}

async function clearHistory() {
  if (!window.confirm(t('admin.confirmClearHistory'))) return;
  try {
    const removed = await clearPlayHistory();
    flash(t('admin.historyCleared', { count: removed }));
    await refreshAll();
  } catch (err) {
    handleError(err);
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
}

function sourceLabel(source: string): string {
  if (source === 'local') return t('admin.sourceLocal');
  if (source === 'library') return t('admin.sourceLibrary');
  return t('admin.sourceRemote');
}

onMounted(() => {
  void ensureAuth();
});

onBeforeUnmount(() => {
  if (noticeTimer) clearTimeout(noticeTimer);
});
</script>

<template>
  <div v-if="!authChecked" class="auth-loading">
    <i class="fa-solid fa-spinner fa-spin"></i>
    <span>{{ t('admin.loading') }}</span>
  </div>
  <div v-else class="admin">
    <header class="topbar">
      <div class="brand">
        <BrandMark />
        <div>
          <h1>{{ t('admin.title') }}</h1>
          <p>{{ t('admin.subtitle') }}</p>
        </div>
      </div>
      <div class="topbar__actions">
        <div class="user-chip">
          <i class="fa-solid fa-user-shield"></i>
          <span>{{ authUser }}</span>
        </div>
        <LanguageToggle />
        <ThemeToggle />
        <button class="glass-btn" :disabled="loading" @click="refreshAll">
          <i class="fa-solid fa-rotate" :class="{ 'fa-spin': loading }"></i>
          <span>{{ t('admin.refresh') }}</span>
        </button>
        <button class="glass-btn glass-btn--danger" @click="doLogout">
          <i class="fa-solid fa-right-from-bracket"></i>
          <span>{{ t('admin.logout') }}</span>
        </button>
        <a class="glass-btn" href="/about">
          <i class="fa-solid fa-circle-info"></i>
          <span>{{ t('admin.about') }}</span>
        </a>
        <a class="glass-btn glass-btn--accent" href="/">
          <i class="fa-solid fa-play"></i>
          <span>{{ t('admin.backToPlayer') }}</span>
        </a>
      </div>
    </header>

    <div v-if="error" class="alert alert--error">
      <i class="fa-solid fa-circle-exclamation"></i>
      <span>{{ error }}</span>
    </div>
    <div v-if="notice" class="alert alert--ok">
      <i class="fa-solid fa-circle-check"></i>
      <span>{{ notice }}</span>
    </div>

    <section class="stats">
      <article class="stat-card">
        <span class="stat-card__icon"><i class="fa-solid fa-database"></i></span>
        <div>
          <span class="stat-card__label">{{ t('admin.statMediaTotal') }}</span>
          <strong class="stat-card__value">{{ stats.mediaTotal }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-card__icon"><i class="fa-solid fa-film"></i></span>
        <div>
          <span class="stat-card__label">{{ t('admin.statVideos') }}</span>
          <strong class="stat-card__value">{{ stats.videoCount }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-card__icon"><i class="fa-solid fa-music"></i></span>
        <div>
          <span class="stat-card__label">{{ t('admin.statAudios') }}</span>
          <strong class="stat-card__value">{{ stats.audioCount }}</strong>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-card__icon"><i class="fa-solid fa-clock-rotate-left"></i></span>
        <div>
          <span class="stat-card__label">{{ t('admin.statHistory') }}</span>
          <strong class="stat-card__value">{{ stats.historyCount }}</strong>
        </div>
      </article>
    </section>

    <div class="admin-grid">
      <section class="panel">
        <h2>
          <i class="fa-solid" :class="editingId === null ? 'fa-plus' : 'fa-pen-to-square'"></i>
          {{ editingId === null ? t('admin.addMedia') : t('admin.editMedia', { id: editingId }) }}
        </h2>
        <form class="media-form" @submit.prevent="submitForm">
          <label>
            <span>{{ t('admin.fieldTitle') }}</span>
            <input v-model="title" type="text" :placeholder="t('admin.titlePlaceholder')" />
          </label>
          <label>
            <span>{{ t('admin.url') }}</span>
            <input v-model="url" type="text" inputmode="url" :placeholder="t('player.urlPlaceholder')" />
          </label>
          <label>
            <span>{{ t('admin.type') }}</span>
            <select v-model="kind">
              <option value="video">{{ t('player.video') }}</option>
              <option value="audio">{{ t('player.audio') }}</option>
            </select>
          </label>
          <div class="media-form__actions">
            <button type="submit" class="glass-btn glass-btn--accent" :disabled="saving">
              <i class="fa-solid" :class="editingId === null ? 'fa-plus' : 'fa-floppy-disk'"></i>
              <span>{{ saving ? t('admin.saving') : editingId === null ? t('admin.add') : t('admin.saveEdit') }}</span>
            </button>
            <button v-if="editingId !== null" type="button" class="glass-btn" @click="resetForm">
              <i class="fa-solid fa-xmark"></i>
              <span>{{ t('admin.cancel') }}</span>
            </button>
          </div>
        </form>
      </section>

      <section class="panel media-panel">
        <div class="panel__head">
          <h2>
            <i class="fa-solid fa-photo-film"></i>
            {{ t('admin.libraryTitle') }}
            <span class="badge">{{ media.length }}</span>
          </h2>
        </div>

        <p v-if="!media.length && !loading" class="empty">
          <i class="fa-solid fa-box-open"></i>
          {{ t('admin.libraryEmpty') }}
        </p>

        <div v-else class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ t('admin.thTitle') }}</th>
                <th>{{ t('admin.thType') }}</th>
                <th>{{ t('admin.thUrl') }}</th>
                <th class="table__actions">{{ t('admin.thActions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in media" :key="item.id">
                <td>
                  <div class="cell-title">
                    <strong>{{ item.title }}</strong>
                    <span>#{{ item.id }} · {{ formatDate(item.updatedAt) }}</span>
                  </div>
                </td>
                <td>
                  <span class="kind-badge" :class="`kind-badge--${item.kind}`">
                    <i :class="item.kind === 'video' ? 'fa-solid fa-film' : 'fa-solid fa-music'"></i>
                    {{ item.kind === 'video' ? t('player.video') : t('player.audio') }}
                  </span>
                </td>
                <td>
                  <a class="url-link" :href="item.url" target="_blank" rel="noreferrer" :title="item.url">
                    {{ item.url }}
                  </a>
                </td>
                <td class="table__actions">
                  <button class="icon-btn" :aria-label="t('admin.edit')" :title="t('admin.edit')" @click="startEdit(item)">
                    <i class="fa-solid fa-pen"></i>
                  </button>
                  <button class="icon-btn icon-btn--danger" :aria-label="t('admin.delete')" :title="t('admin.delete')" @click="removeItem(item)">
                    <i class="fa-solid fa-trash-can"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <section class="panel settings-panel">
      <h2>
        <i class="fa-solid fa-user-shield"></i>
        {{ t('admin.accountTitle') }}
      </h2>
      <form class="media-form credential-form" @submit.prevent="submitCredentials">
        <label>
          <span>{{ t('admin.username') }}</span>
          <input
            v-model="credentialUsername"
            type="text"
            maxlength="64"
            autocomplete="username"
            :placeholder="t('admin.usernamePlaceholder')"
          />
        </label>
        <label>
          <span>{{ t('admin.newPassword') }}</span>
          <input
            v-model="credentialPassword"
            type="password"
            autocomplete="new-password"
            :placeholder="t('admin.newPasswordPlaceholder')"
          />
        </label>
        <label v-if="credentialPassword">
          <span>{{ t('admin.confirmPassword') }}</span>
          <input
            v-model="credentialConfirm"
            type="password"
            autocomplete="new-password"
            :placeholder="t('admin.confirmPasswordPlaceholder')"
          />
        </label>
        <div class="media-form__actions">
          <button type="submit" class="glass-btn glass-btn--accent" :disabled="credentialSaving">
            <i class="fa-solid" :class="credentialSaving ? 'fa-spinner fa-spin' : 'fa-floppy-disk'"></i>
            <span>{{ credentialSaving ? t('admin.saving') : t('admin.saveAccount') }}</span>
          </button>
        </div>
      </form>
    </section>

    <section class="panel settings-panel">
      <h2>
        <i class="fa-solid fa-sliders"></i>
        {{ t('admin.loginSettingsTitle') }}
      </h2>
      <div class="setting-row">
        <div class="setting-row__text">
          <strong>{{ t('admin.loginGirlTitle') }}</strong>
          <span>{{ t('admin.loginGirlDesc') }}</span>
        </div>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="loginGirlEnabled"
          :class="{ 'is-on': loginGirlEnabled }"
          :disabled="settingsSaving"
          :aria-label="t('admin.loginGirlTitle')"
          @click="toggleLoginGirl"
        >
          <span class="switch__thumb"></span>
        </button>
      </div>
      <div class="setting-row">
        <div class="setting-row__text">
          <strong>{{ t('admin.guestAccessTitle') }}</strong>
          <span>{{ t('admin.guestAccessDesc') }}</span>
        </div>
        <button
          class="switch"
          type="button"
          role="switch"
          :aria-checked="guestAccessEnabled"
          :class="{ 'is-on': guestAccessEnabled }"
          :disabled="guestAccessSaving"
          :aria-label="t('admin.guestAccessTitle')"
          @click="toggleGuestAccess"
        >
          <span class="switch__thumb"></span>
        </button>
      </div>
    </section>

    <section class="panel history-panel">
      <div class="panel__head">
        <h2>
          <i class="fa-solid fa-clock-rotate-left"></i>
          {{ t('admin.historyTitle') }}
          <span class="badge">{{ history.length }}</span>
        </h2>
        <button v-if="history.length" class="glass-btn glass-btn--danger" @click="clearHistory">
          <i class="fa-solid fa-trash-can"></i>
          <span>{{ t('admin.clearHistory') }}</span>
        </button>
      </div>

      <p v-if="!history.length && !loading" class="empty">
        <i class="fa-solid fa-inbox"></i>
        {{ t('admin.historyEmpty') }}
      </p>

      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>{{ t('admin.thMedia') }}</th>
              <th>{{ t('admin.thType') }}</th>
              <th>{{ t('admin.thSource') }}</th>
              <th>{{ t('admin.thPlayedAt') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in history" :key="entry.id">
              <td>
                <div class="cell-title">
                  <strong>{{ entry.title }}</strong>
                  <span>{{ entry.url }}</span>
                </div>
              </td>
              <td>
                <span class="kind-badge" :class="`kind-badge--${entry.kind}`">
                  <i :class="entry.kind === 'video' ? 'fa-solid fa-film' : 'fa-solid fa-music'"></i>
                  {{ entry.kind === 'video' ? t('player.video') : t('player.audio') }}
                </span>
              </td>
              <td>
                <span class="source-tag">
                  <i
                    :class="
                      entry.source === 'local'
                        ? 'fa-solid fa-hard-drive'
                        : entry.source === 'library'
                          ? 'fa-solid fa-database'
                          : 'fa-solid fa-globe'
                    "
                  ></i>
                  {{ sourceLabel(entry.source) }}
                </span>
              </td>
              <td class="time-cell">{{ formatDate(entry.playedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <MobileNav admin :loading="loading" @refresh="refreshAll" @logout="doLogout" />
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.admin {
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px clamp(16px, 3vw, 36px) 40px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.auth-loading {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: $text-muted;
  font-size: 14px;

  i {
    color: $accent;
  }
}

.user-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 13px;
  border-radius: $radius-pill;
  border: 1px solid $border-subtle;
  background: $chip-bg;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;
  color: $text-muted;
  font-size: 12px;

  i {
    color: $accent;
  }
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 4px;
  flex-wrap: wrap;

  &__actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 14px;

  &__mark {
    width: 50px;
    height: 50px;
    display: grid;
    place-items: center;
    border-radius: 17px;
    font-size: 18px;
    color: $md-on-primary;
    background:
      linear-gradient(160deg, rgba(255, 255, 255, 0.6), transparent 48%),
      linear-gradient(135deg, $accent-strong, $accent);
    border: 1px solid rgba(255, 255, 255, 0.5);
    box-shadow:
      0 12px 30px rgba(168, 199, 250, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.65);
  }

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

  &:hover:not(:disabled) {
    border-color: $border-strong;
    background: rgba(255, 255, 255, 0.16);
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: scale(0.96);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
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

  &--danger {
    color: $danger;
    &:hover:not(:disabled) {
      background: rgba(255, 180, 171, 0.14);
      border-color: rgba(255, 180, 171, 0.45);
    }
  }
}

.alert {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 15px;
  border-radius: $radius-md;
  font-size: 13px;
  border: 1px solid $border-subtle;
  backdrop-filter: $glass-blur;

  &--error {
    color: $error-text;
    background: $error-surface;
    border-color: $error-border;
  }

  &--ok {
    color: $ok-text;
    background: $ok-surface;
    border-color: $ok-border;
  }
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border: 1px solid $border-subtle;
  border-radius: $radius-md;
  background:
    $glass-highlight,
    $bg-panel;
  box-shadow: $glass-shadow;
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;

  &__icon {
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 14px;
    color: $accent-strong;
    background: rgba(168, 199, 250, 0.14);
    border: 1px solid rgba(168, 199, 250, 0.3);
    font-size: 16px;
  }

  &__label {
    display: block;
    color: $text-muted;
    font-size: 12px;
    margin-bottom: 3px;
  }

  &__value {
    font-size: 24px;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
}

.admin-grid {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.panel {
  position: relative;
  padding: 18px;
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

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
    flex-wrap: wrap;

    h2 {
      margin: 0;
      flex-wrap: wrap;
    }
  }
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  padding: 2px 8px;
  border-radius: $radius-pill;
  font-size: 11px;
  font-weight: 600;
  color: $accent-strong;
  background: rgba(168, 199, 250, 0.15);
  border: 1px solid rgba(168, 199, 250, 0.3);
}

.media-form {
  display: flex;
  flex-direction: column;
  gap: 12px;

  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: $text-muted;
  }

  input,
  select {
    width: 100%;
    padding: 11px 13px;
    border-radius: 14px;
    border: 1px solid $border-subtle;
    background: $input-bg;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.15);
    color: $text-primary;
    outline: none;
    transition:
      border-color 0.18s ease,
      background 0.18s ease;

    &:focus {
      border-color: rgba(168, 199, 250, 0.65);
      background: $input-bg-focus;
    }

    &::placeholder {
      color: $text-muted;
      opacity: 0.65;
    }
  }

  select option {
    background: $md-surface-container;
    color: $text-primary;
  }

  &__actions {
    display: flex;
    gap: 10px;
    margin-top: 4px;
    flex-wrap: wrap;
  }
}

.credential-form {
  max-width: 480px;
}

.table-wrap {
  overflow-x: auto;
}

.table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0 8px;
  font-size: 13px;

  th {
    padding: 0 12px 4px;
    text-align: left;
    font-size: 11px;
    font-weight: 600;
    color: $text-muted;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    white-space: nowrap;
  }

  td {
    padding: 11px 12px;
    vertical-align: middle;
    background: $surface-soft;
    border-top: 1px solid $border-subtle;
    border-bottom: 1px solid $border-subtle;
    transition: background 0.18s ease;

    &:first-child {
      border-left: 1px solid $border-subtle;
      border-radius: $radius-md 0 0 $radius-md;
    }

    &:last-child {
      border-right: 1px solid $border-subtle;
      border-radius: 0 $radius-md $radius-md 0;
    }
  }

  tbody tr:hover td {
    background: rgba(168, 199, 250, 0.1);
  }

  &__actions {
    width: 1%;
    white-space: nowrap;
    text-align: right !important;
  }
}

.cell-title {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 140px;

  strong {
    font-weight: 550;
    word-break: break-word;
  }

  span {
    color: $text-muted;
    font-size: 11px;
    max-width: 320px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.kind-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: $radius-pill;
  font-size: 11px;
  white-space: nowrap;
  border: 1px solid $border-subtle;

  &--video {
    color: $accent-strong;
    background: rgba(168, 199, 250, 0.13);
    border-color: rgba(168, 199, 250, 0.3);
  }

  &--audio {
    color: $accent-warm;
    background: rgba(255, 181, 154, 0.12);
    border-color: rgba(255, 181, 154, 0.3);
  }
}

.url-link {
  display: block;
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: $text-muted;
  text-decoration: none;
  font-size: 12px;

  &:hover {
    color: $accent-strong;
    text-decoration: underline;
  }
}

.source-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: $radius-pill;
  font-size: 11px;
  color: $text-muted;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid $border-subtle;
  white-space: nowrap;
}

.time-cell {
  color: $text-muted;
  font-size: 12px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: inline-grid;
  place-items: center;
  border-radius: 50%;
  color: $text-muted;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid $border-subtle;
  font-size: 12px;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    transform 0.18s $ease-ios;

  & + & {
    margin-left: 6px;
  }

  &:hover {
    color: $text-primary;
    background: rgba(255, 255, 255, 0.14);
    transform: translateY(-1px);
  }

  &--danger:hover {
    color: $danger;
    background: rgba(255, 180, 171, 0.13);
  }
}

.setting-row + .setting-row {
  margin-top: 12px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 14px 16px;
  border-radius: $radius-md;
  border: 1px solid $border-subtle;
  background: $surface-soft;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);

  &__text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;

    strong {
      font-size: 14px;
      font-weight: 550;
    }

    span {
      color: $text-muted;
      font-size: 12px;
      line-height: 1.5;
    }
  }
}

.switch {
  position: relative;
  width: 54px;
  height: 31px;
  flex-shrink: 0;
  padding: 0;
  border-radius: $radius-pill;
  border: 1px solid $border-subtle;
  background: rgba(148, 163, 184, 0.28);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.22);
  transition:
    background 0.22s ease,
    border-color 0.22s ease,
    box-shadow 0.22s ease;

  &__thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 25px;
    height: 25px;
    border-radius: 50%;
    background: #fff;
    box-shadow:
      0 2px 8px rgba(2, 6, 23, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.9);
    transition: transform 0.24s $ease-ios;
  }

  &.is-on {
    background:
      linear-gradient(160deg, rgba(255, 255, 255, 0.35), transparent 48%),
      linear-gradient(135deg, $accent-strong, $accent);
    border-color: rgba(255, 255, 255, 0.4);
    box-shadow:
      0 6px 18px rgba(168, 199, 250, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.5);

    .switch__thumb {
      transform: translateX(23px);
    }
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
}

.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 0;
  padding: 26px 12px;
  color: $text-muted;
  font-size: 13px;
  border: 1px dashed rgba(255, 255, 255, 0.16);
  border-radius: $radius-md;

  i {
    font-size: 16px;
    opacity: 0.7;
  }
}

@media (max-width: 1000px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .admin-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .topbar__actions {
    display: none;
  }

  .admin {
    padding-bottom: calc(88px + env(safe-area-inset-bottom));
  }
}

@media (max-width: 560px) {
  .stats {
    grid-template-columns: 1fr;
  }
}
</style>
