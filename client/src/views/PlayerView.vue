<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import MediaPlayer from '../components/MediaPlayer.vue';
import BrandMark from '../components/BrandMark.vue';
import LanguageToggle from '../components/LanguageToggle.vue';
import MobileNav from '../components/MobileNav.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import { t } from '../lang';
import { listMedia, recordPlay, type LibraryMedia } from '../api';
import {
  detectKind,
  normalizeMediaUrl,
  proxiedStreamUrl,
  titleFromUrl,
  type MediaItem,
  type MediaKind,
} from '../types';

type KindChoice = 'auto' | MediaKind;

const playlist = ref<MediaItem[]>([]);
const currentId = ref<string | null>(null);
const urlInput = ref('');
const kindChoice = ref<KindChoice>('auto');
const formError = ref('');
const dragging = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

const library = ref<LibraryMedia[]>([]);
const libraryLoading = ref(false);
const libraryError = ref('');

let nextId = 1;
function createId(): string {
  return `media-${Date.now()}-${nextId++}`;
}

const currentIndex = computed(() =>
  playlist.value.findIndex((item) => item.id === currentId.value),
);
const currentItem = computed(
  () => playlist.value.find((item) => item.id === currentId.value) ?? null,
);
const hasNext = computed(() => currentIndex.value >= 0 && currentIndex.value < playlist.value.length - 1);
const hasPrev = computed(() => currentIndex.value > 0);

function addItem(item: MediaItem) {
  playlist.value.push(item);
  currentId.value = item.id;
}

function addFromUrl() {
  formError.value = '';
  const normalized = normalizeMediaUrl(urlInput.value);
  if (!normalized) {
    formError.value = t('player.invalidUrl');
    return;
  }
  const kind = kindChoice.value === 'auto' ? detectKind(normalized) : kindChoice.value;
  addItem({
    id: createId(),
    title: titleFromUrl(normalized),
    src: proxiedStreamUrl(normalized),
    origin: normalized,
    kind,
    source: 'remote',
  });
  urlInput.value = '';
}

function addFromLibrary(media: LibraryMedia) {
  addItem({
    id: createId(),
    title: media.title,
    src: proxiedStreamUrl(media.url),
    origin: media.url,
    kind: media.kind,
    source: 'remote',
    libraryId: media.id,
  });
}

function addFiles(files: FileList | File[]) {
  for (const file of Array.from(files)) {
    const kind = kindChoice.value === 'auto' ? detectKind(file.name, file.type) : kindChoice.value;
    addItem({
      id: createId(),
      title: file.name,
      src: URL.createObjectURL(file),
      kind,
      source: 'local',
      file,
    });
  }
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  if (input.files) addFiles(input.files);
  input.value = '';
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  if (event.dataTransfer?.files.length) {
    addFiles(event.dataTransfer.files);
  }
}

function selectItem(id: string) {
  if (currentId.value === id) return;
  currentId.value = id;
}

function removeItem(id: string) {
  const index = playlist.value.findIndex((item) => item.id === id);
  if (index < 0) return;
  const [removed] = playlist.value.splice(index, 1);
  if (removed?.source === 'local') {
    URL.revokeObjectURL(removed.src);
  }
  if (currentId.value === id) {
    const fallback = playlist.value[index] ?? playlist.value[index - 1] ?? null;
    currentId.value = fallback?.id ?? null;
  }
}

function playOffset(delta: number) {
  const target = playlist.value[currentIndex.value + delta];
  if (target) currentId.value = target.id;
}

function onEnded() {
  if (hasNext.value) {
    playOffset(1);
  }
}

function onStarted() {
  const item = currentItem.value;
  if (!item) return;
  void recordPlay({
    mediaId: item.libraryId ?? null,
    title: item.title,
    url: item.origin ?? item.title,
    kind: item.kind,
    source: item.libraryId ? 'library' : item.source,
  }).catch(() => undefined);
}

async function refreshLibrary() {
  libraryLoading.value = true;
  libraryError.value = '';
  try {
    library.value = await listMedia();
  } catch (error) {
    libraryError.value = error instanceof Error ? error.message : t('player.libraryError');
  } finally {
    libraryLoading.value = false;
  }
}

function clearPlaylist() {
  for (const item of playlist.value) {
    if (item.source === 'local') URL.revokeObjectURL(item.src);
  }
  playlist.value = [];
  currentId.value = null;
}

onMounted(() => {
  void refreshLibrary();
});

onBeforeUnmount(clearPlaylist);
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="brand">
        <BrandMark />
        <div>
          <h1>{{ t('appName') }}</h1>
          <p>{{ t('player.subtitle') }}</p>
        </div>
      </div>
      <div class="topbar__actions">
        <div class="topbar__pill">
          <i class="fa-solid fa-circle-play"></i>
          <span>{{ t('player.pill') }}</span>
        </div>
        <LanguageToggle />
        <ThemeToggle />
        <a class="topbar__link" href="/about">
          <i class="fa-solid fa-circle-info"></i>
          <span>{{ t('player.about') }}</span>
        </a>
        <a class="topbar__link" href="/admin">
          <i class="fa-solid fa-sliders"></i>
          <span>{{ t('player.admin') }}</span>
        </a>
      </div>
    </header>

    <main class="layout">
      <div class="main-column">
        <MediaPlayer :item="currentItem" @ended="onEnded" @started="onStarted" />

        <div class="transport">
          <button :disabled="!hasPrev" @click="playOffset(-1)">
            <i class="fa-solid fa-backward-step"></i>
            <span>{{ t('player.previous') }}</span>
          </button>
          <button :disabled="!hasNext" @click="playOffset(1)">
            <span>{{ t('player.next') }}</span>
            <i class="fa-solid fa-forward-step"></i>
          </button>
          <span class="transport__count">
            {{ playlist.length ? `${currentIndex + 1} / ${playlist.length}` : t('player.playlistEmpty') }}
          </span>
        </div>
      </div>

      <aside class="sidebar">
        <section class="panel">
          <h2>
            <i class="fa-solid fa-link"></i>
            {{ t('player.addUrlTitle') }}
          </h2>
          <form class="add-form" @submit.prevent="addFromUrl">
            <input
              v-model="urlInput"
              type="text"
              inputmode="url"
              :placeholder="t('player.urlPlaceholder')"
              :aria-label="t('player.addUrlTitle')"
            />
            <div class="add-form__row">
              <select v-model="kindChoice" :aria-label="t('player.mediaType')">
                <option value="auto">{{ t('player.auto') }}</option>
                <option value="video">{{ t('player.video') }}</option>
                <option value="audio">{{ t('player.audio') }}</option>
              </select>
              <button type="submit">
                <i class="fa-solid fa-plus"></i>
                <span>{{ t('player.addAndPlay') }}</span>
              </button>
            </div>
            <p v-if="formError" class="form-error">
              <i class="fa-solid fa-circle-exclamation"></i>
              {{ formError }}
            </p>
          </form>
        </section>

        <section class="panel">
          <h2>
            <i class="fa-solid fa-folder-open"></i>
            {{ t('player.localTitle') }}
          </h2>
          <div
            class="dropzone"
            :class="{ 'is-dragging': dragging }"
            role="button"
            tabindex="0"
            @click="fileInput?.click()"
            @keydown.enter.space.prevent="fileInput?.click()"
            @dragover.prevent="dragging = true"
            @dragleave.prevent="dragging = false"
            @drop.prevent="onDrop"
          >
            <i class="fa-solid fa-cloud-arrow-up dropzone__icon"></i>
            <strong>{{ t('player.localHint') }}</strong>
            <span>{{ t('player.localFormats') }}</span>
          </div>
          <input
            ref="fileInput"
            class="hidden-input"
            type="file"
            accept="video/*,audio/*,.mkv,.flac,.m4a,.avi,.mov,.flv,.wmv,.ts,.m2ts,.mpg,.mpeg,.rmvb,.3gp,.ogv"
            multiple
            @change="onFileChange"
          />
        </section>

        <section class="panel">
          <div class="panel__head">
            <h2>
              <i class="fa-solid fa-database"></i>
              {{ t('player.libraryTitle') }}
            </h2>
            <button class="text-btn" :disabled="libraryLoading" @click="refreshLibrary">
              <i class="fa-solid fa-rotate" :class="{ 'fa-spin': libraryLoading }"></i>
              <span>{{ t('player.refresh') }}</span>
            </button>
          </div>

          <p v-if="libraryError" class="form-error">
            <i class="fa-solid fa-triangle-exclamation"></i>
            {{ libraryError }}
          </p>
          <p v-else-if="!library.length && !libraryLoading" class="playlist-empty">
            <i class="fa-solid fa-box-open"></i>
            {{ t('player.libraryEmpty') }}
          </p>
          <ul v-else class="library-list">
            <li v-for="media in library" :key="media.id" class="library-list__item">
              <button class="library-list__main" @click="addFromLibrary(media)">
                <span class="library-list__icon">
                  <i :class="media.kind === 'video' ? 'fa-solid fa-film' : 'fa-solid fa-music'"></i>
                </span>
                <span class="playlist__info">
                  <span class="playlist__title">{{ media.title }}</span>
                  <span class="playlist__meta">
                    {{ media.kind === 'video' ? t('player.video') : t('player.audio') }} · {{ t('player.clickToPlay') }}
                  </span>
                </span>
                <i class="fa-solid fa-circle-play library-list__play"></i>
              </button>
            </li>
          </ul>
        </section>

        <section class="panel playlist-panel">
          <div class="panel__head">
            <h2>
              <i class="fa-solid fa-list-ul"></i>
              {{ t('player.playlistTitle') }}
            </h2>
            <button v-if="playlist.length" class="text-btn" @click="clearPlaylist">
              <i class="fa-solid fa-trash-can"></i>
              <span>{{ t('player.clear') }}</span>
            </button>
          </div>

          <p v-if="!playlist.length" class="playlist-empty">
            <i class="fa-solid fa-inbox"></i>
            {{ t('player.playlistEmptyHint') }}
          </p>

          <ul v-else class="playlist">
            <li
              v-for="(item, index) in playlist"
              :key="item.id"
              class="playlist__item"
              :class="{ 'is-active': item.id === currentId }"
            >
              <button class="playlist__main" @click="selectItem(item.id)">
                <span class="playlist__index">
                  <span v-if="item.id === currentId" class="playlist__playing">
                    <i class="fa-solid fa-volume-high"></i>
                  </span>
                  <span v-else>{{ index + 1 }}</span>
                </span>
                <span class="playlist__info">
                  <span class="playlist__title">{{ item.title }}</span>
                  <span class="playlist__meta">
                    <i :class="item.kind === 'video' ? 'fa-solid fa-film' : 'fa-solid fa-music'"></i>
                    {{ item.kind === 'video' ? t('player.video') : t('player.audio') }}
                    <i class="fa-solid fa-circle-dot"></i>
                    <i :class="item.source === 'local' ? 'fa-solid fa-hard-drive' : 'fa-solid fa-globe'"></i>
                    {{ item.source === 'local' ? t('player.localSource') : t('player.remoteSource') }}
                  </span>
                </span>
              </button>
              <button class="playlist__remove" :aria-label="t('player.remove')" @click="removeItem(item.id)">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </li>
          </ul>
        </section>
      </aside>
    </main>

    <MobileNav />
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.app {
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px clamp(16px, 3vw, 36px) 40px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;

  &__actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  &__pill,
  &__link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 14px;
    border-radius: $radius-pill;
    border: 1px solid $border-subtle;
    background: rgba(255, 255, 255, 0.08);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24);
    backdrop-filter: $glass-blur;
    -webkit-backdrop-filter: $glass-blur;
    color: $text-muted;
    font-size: 12px;
    letter-spacing: 0.04em;
    text-decoration: none;
    transition:
      background 0.18s ease,
      border-color 0.18s ease,
      color 0.18s ease;

    &:hover {
      color: $text-primary;
      border-color: $border-strong;
      background: rgba(255, 255, 255, 0.14);
    }
  }

  &__pill {
    text-transform: uppercase;
  }

  &__link {
    color: $accent-strong;
    font-size: 13px;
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
    letter-spacing: 0.01em;
  }

  p {
    margin: 2px 0 0;
    color: $text-muted;
    font-size: 13px;
  }
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 22px;
  align-items: start;
}

.main-column {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.transport {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid $border-subtle;
  border-radius: $radius-md;
  background:
    $glass-highlight,
    rgba(24, 30, 44, 0.36);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 12px 30px rgba(2, 6, 23, 0.25);
  backdrop-filter: $glass-blur;
  -webkit-backdrop-filter: $glass-blur;

  button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 9px 14px;
    border-radius: $radius-pill;
    font-size: 13px;
    color: $text-primary;
    background: rgba(255, 255, 255, 0.09);
    border: 1px solid $border-subtle;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
    transition:
      transform 0.18s $ease-ios,
      background 0.18s ease,
      border-color 0.18s ease;

    &:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.16);
      border-color: $border-strong;
      transform: translateY(-1px);
    }

    &:active:not(:disabled) {
      transform: scale(0.96);
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  &__count {
    margin-left: auto;
    color: $text-muted;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
}

.sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
    background: linear-gradient(130deg, rgba(255, 255, 255, 0.2), transparent 30%);
    opacity: 0.7;
  }

  > * {
    position: relative;
  }

  h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 12px;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.01em;

    i {
      color: $accent;
      font-size: 14px;
    }
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;

    h2 {
      margin: 0;
    }
  }
}

.add-form {
  display: flex;
  flex-direction: column;
  gap: 10px;

  input,
  select {
    width: 100%;
    padding: 11px 14px;
    border-radius: 14px;
    border: 1px solid $border-subtle;
    background: $input-bg;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.15);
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

    option {
      background: $md-surface-container;
      color: $text-primary;
    }
  }

  &__row {
    display: grid;
    grid-template-columns: 112px 1fr;
    gap: 10px;

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 11px 12px;
      border-radius: 14px;
      font-weight: 600;
      font-size: 13px;
      color: $md-on-primary;
      background:
        linear-gradient(160deg, rgba(255, 255, 255, 0.5), transparent 48%),
        linear-gradient(135deg, $accent-strong, $accent);
      border: 1px solid rgba(255, 255, 255, 0.45);
      box-shadow:
        0 8px 20px rgba(168, 199, 250, 0.3),
        inset 0 1px 0 rgba(255, 255, 255, 0.6);
      transition:
        transform 0.18s $ease-ios,
        filter 0.15s ease;

      &:hover {
        filter: brightness(1.06);
        transform: translateY(-1px);
      }

      &:active {
        transform: scale(0.97);
      }
    }
  }
}

.form-error {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12px;
  color: $danger;
}

.dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 22px 12px;
  text-align: center;
  border: 1px solid $border-subtle;
  border-radius: $radius-md;
  background: $surface-soft;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background 0.18s ease,
    transform 0.18s $ease-ios;

  &__icon {
    margin-bottom: 6px;
    font-size: 22px;
    color: $accent;
    filter: drop-shadow(0 0 14px rgba(168, 199, 250, 0.5));
  }

  strong {
    font-size: 14px;
    font-weight: 600;
  }

  span {
    font-size: 12px;
    color: $text-muted;
  }

  &:hover,
  &.is-dragging {
    border-color: rgba(168, 199, 250, 0.65);
    background: rgba(168, 199, 250, 0.12);
    transform: translateY(-1px);
  }
}

.hidden-input {
  display: none;
}

.text-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: $radius-pill;
  border: 1px solid $border-subtle;
  background: rgba(255, 255, 255, 0.07);
  font-size: 12px;
  color: $text-muted;
  transition:
    color 0.15s ease,
    background 0.15s ease;

  &:hover:not(:disabled) {
    color: $text-primary;
    background: rgba(255, 255, 255, 0.14);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.playlist-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: $text-muted;
  font-size: 13px;
  line-height: 1.6;

  i {
    font-size: 16px;
    opacity: 0.7;
  }
}

.library-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;

  &__item {
    border-radius: $radius-md;
    background: $surface-soft;
    border: 1px solid $border-subtle;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    transition:
      background 0.18s ease,
      border-color 0.18s ease;

    &:hover {
      background: rgba(168, 199, 250, 0.12);
      border-color: rgba(168, 199, 250, 0.4);
    }
  }

  &__main {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    text-align: left;
  }

  &__icon {
    width: 30px;
    height: 30px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border-radius: 10px;
    color: $accent-strong;
    background: rgba(168, 199, 250, 0.14);
    border: 1px solid rgba(168, 199, 250, 0.3);
    font-size: 12px;
  }

  &__play {
    margin-left: auto;
    color: $text-muted;
    font-size: 15px;
  }
}

.playlist {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 360px;
  overflow-y: auto;

  &__item {
    display: flex;
    align-items: stretch;
    gap: 6px;
    border-radius: $radius-md;
    background: $surface-soft;
    border: 1px solid $border-subtle;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    transition:
      background 0.18s ease,
      border-color 0.18s ease,
      transform 0.18s $ease-ios;

    &:hover {
      background: $surface-soft-hover;
      border-color: $border-subtle;
    }

    &.is-active {
      border-color: rgba(168, 199, 250, 0.55);
      background: rgba(168, 199, 250, 0.15);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.22),
        0 0 18px rgba(168, 199, 250, 0.14);
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px;
    text-align: left;
  }

  &__index {
    width: 24px;
    flex-shrink: 0;
    font-size: 12px;
    color: $text-muted;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  &__playing {
    color: $accent;
    filter: drop-shadow(0 0 8px rgba(168, 199, 250, 0.6));
  }

  &__info {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__title {
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__meta {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    color: $text-muted;

    i {
      font-size: 10px;
      opacity: 0.8;
    }
  }

  &__remove {
    padding: 0 12px;
    color: $text-muted;
    font-size: 13px;
    border-radius: 0 $radius-md $radius-md 0;
    transition:
      color 0.15s ease,
      background 0.15s ease;

    &:hover {
      color: $danger;
      background: rgba(255, 180, 171, 0.12);
    }
  }
}

@media (max-width: 960px) {
  .layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .topbar__actions {
    display: none;
  }

  .app {
    padding-bottom: calc(88px + env(safe-area-inset-bottom));
  }
}

@media (max-width: 560px) {
  .topbar__pill {
    display: none;
  }
}
</style>
