<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { MediaItem } from '../types';

const props = defineProps<{
  item: MediaItem | null;
}>();

const emit = defineEmits<{
  (e: 'ended'): void;
  (e: 'started'): void;
}>();

let startedReported = false;

const playerShell = ref<HTMLElement | null>(null);
const mediaEl = ref<HTMLVideoElement | null>(null);
const videoEl = ref<HTMLVideoElement | null>(null);

const playing = ref(false);
const waiting = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const buffered = ref(0);
const volume = ref(0.85);
const muted = ref(false);
const playbackRate = ref(1);
const errorMessage = ref('');
const isFullscreen = ref(false);

const progressPercent = computed(() => {
  if (!duration.value || Number.isNaN(duration.value)) return 0;
  return Math.min(100, (currentTime.value / duration.value) * 100);
});

const bufferedPercent = computed(() => {
  if (!duration.value || Number.isNaN(duration.value)) return 0;
  return Math.min(100, (buffered.value / duration.value) * 100);
});

const volumePercent = computed(() => (muted.value ? 0 : volume.value * 100));

const volumeIcon = computed(() => {
  if (volumePercent.value === 0) return 'fa-solid fa-volume-xmark';
  if (volumePercent.value < 50) return 'fa-solid fa-volume-low';
  return 'fa-solid fa-volume-high';
});

const timeLabel = computed(() => `${formatTime(currentTime.value)} / ${formatTime(duration.value)}`);

function bindEl() {
  const el = videoEl.value;
  if (el) mediaEl.value = el;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function resetState() {
  startedReported = false;
  playing.value = false;
  waiting.value = false;
  currentTime.value = 0;
  duration.value = 0;
  buffered.value = 0;
  errorMessage.value = '';
}

async function loadAndPlay(item: MediaItem) {
  await nextTick();
  bindEl();
  const el = mediaEl.value;
  if (!el) return;
  resetState();
  el.volume = volume.value;
  el.muted = muted.value;
  el.playbackRate = playbackRate.value;
  el.load();
  try {
    await el.play();
  } catch {
    // Autoplay may be rejected; the user can press play.
  }
}

watch(
  () => props.item,
  (item) => {
    if (item) {
      void loadAndPlay(item);
    } else {
      const el = mediaEl.value;
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
      resetState();
    }
  },
  { immediate: true },
);

function togglePlay() {
  const el = mediaEl.value;
  if (!el || !props.item) return;
  if (el.paused) {
    void el.play().catch(() => undefined);
  } else {
    el.pause();
  }
}

function onPlay() {
  playing.value = true;
  errorMessage.value = '';
  if (!startedReported) {
    startedReported = true;
    emit('started');
  }
}

function onPause() {
  playing.value = false;
  waiting.value = false;
}

function onWaiting() {
  waiting.value = true;
}

function onPlaying() {
  waiting.value = false;
  playing.value = true;
  errorMessage.value = '';
}

function onTimeUpdate() {
  const el = mediaEl.value;
  if (!el) return;
  currentTime.value = el.currentTime;
  if (Number.isFinite(el.duration)) duration.value = el.duration;
  if (el.buffered.length > 0) {
    buffered.value = el.buffered.end(el.buffered.length - 1);
  }
}

function onLoadedMetadata() {
  const el = mediaEl.value;
  if (!el) return;
  duration.value = Number.isFinite(el.duration) ? el.duration : 0;
}

function onEnded() {
  playing.value = false;
  emit('ended');
}

function onError() {
  waiting.value = false;
  playing.value = false;
  errorMessage.value = '无法加载该媒体，请检查地址、格式或跨域限制。';
}

function seekFromEvent(event: Event) {
  const el = mediaEl.value;
  const input = event.target as HTMLInputElement;
  if (!el || !duration.value) return;
  const next = Number(input.value);
  if (Number.isFinite(next)) {
    el.currentTime = next;
    currentTime.value = next;
  }
}

function setVolumeFromEvent(event: Event) {
  const el = mediaEl.value;
  const input = event.target as HTMLInputElement;
  const next = Number(input.value) / 100;
  volume.value = Math.min(1, Math.max(0, next));
  muted.value = volume.value === 0;
  if (el) {
    el.volume = volume.value;
    el.muted = muted.value;
  }
}

function toggleMute() {
  const el = mediaEl.value;
  muted.value = !muted.value;
  if (el) el.muted = muted.value;
}

function changeRate(event: Event) {
  const el = mediaEl.value;
  const select = event.target as HTMLSelectElement;
  const next = Number(select.value);
  playbackRate.value = next;
  if (el) el.playbackRate = next;
}

async function toggleFullscreen() {
  const shell = playerShell.value;
  if (!shell) return;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await shell.requestFullscreen();
    }
  } catch {
    // Fullscreen is not available in this environment.
  }
}

function onFullscreenChange() {
  isFullscreen.value = document.fullscreenElement === playerShell.value;
}

onMounted(() => {
  bindEl();
  window.addEventListener('fullscreenchange', onFullscreenChange);
});

onBeforeUnmount(() => {
  window.removeEventListener('fullscreenchange', onFullscreenChange);
});

defineExpose({ togglePlay });
</script>

<template>
  <section ref="playerShell" class="player" :class="{ 'is-fullscreen': isFullscreen }">
    <div class="stage" :class="{ 'is-audio': item?.kind === 'audio' }">
      <video
        ref="videoEl"
        class="media"
        preload="metadata"
        playsinline
        :src="item?.src"
        @click="togglePlay"
        @play="onPlay"
        @pause="onPause"
        @playing="onPlaying"
        @waiting="onWaiting"
        @timeupdate="onTimeUpdate"
        @loadedmetadata="onLoadedMetadata"
        @durationchange="onLoadedMetadata"
        @ended="onEnded"
        @error="onError"
      ></video>

      <div v-if="!item" class="empty">
        <img class="empty__logo" src="/logo.jpg" alt="MultiWebMedia 网络多功能播放器" />
        <div class="empty__overlay"></div>
        <p class="empty__hint">
          <i class="fa-solid fa-circle-plus"></i>
          从右侧添加网络地址或本地音视频文件
        </p>
      </div>

      <div v-else-if="item.kind === 'audio'" class="audio-stage">
        <div class="audio-stage__disc" :class="{ 'is-spinning': playing }">
          <i class="fa-solid fa-music"></i>
        </div>
        <p class="audio-stage__title">{{ item.title }}</p>
        <p class="audio-stage__meta">
          <i class="fa-solid fa-headphones"></i>
          音频 · {{ item.source === 'local' ? '本地文件' : '网络流' }}
        </p>
      </div>

      <div v-if="waiting && item" class="loading-overlay" aria-label="缓冲中">
        <div class="loading-overlay__card">
          <img src="/icon.png" alt="MultiWebMedia" />
          <i class="fa-solid fa-spinner fa-spin"></i>
        </div>
      </div>

      <div v-if="errorMessage" class="error-banner">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <span>{{ errorMessage }}</span>
      </div>
    </div>

    <div class="controls">
      <div class="progress">
        <div class="progress__track">
          <div class="progress__buffered" :style="{ width: `${bufferedPercent}%` }"></div>
          <div class="progress__played" :style="{ width: `${progressPercent}%` }"></div>
        </div>
        <input
          class="progress__input"
          type="range"
          min="0"
          :max="duration || 0"
          step="0.01"
          :value="currentTime"
          :disabled="!item || !duration"
          aria-label="播放进度"
          @input="seekFromEvent"
        />
      </div>

      <div class="controls__row">
        <div class="controls__left">
          <button class="icon-btn primary" :disabled="!item" aria-label="播放/暂停" @click="togglePlay">
            <i :class="playing ? 'fa-solid fa-pause' : 'fa-solid fa-play'"></i>
          </button>
          <span class="time">{{ timeLabel }}</span>
        </div>

        <div class="controls__right">
          <label class="rate">
            <span class="sr-only">倍速</span>
            <i class="fa-solid fa-gauge-high"></i>
            <select :value="playbackRate" :disabled="!item" aria-label="播放倍速" @change="changeRate">
              <option v-for="rate in [0.5, 0.75, 1, 1.25, 1.5, 2]" :key="rate" :value="rate">
                {{ rate }}x
              </option>
            </select>
          </label>

          <button class="icon-btn" :disabled="!item" :aria-label="muted ? '取消静音' : '静音'" @click="toggleMute">
            <i :class="volumeIcon"></i>
          </button>
          <input
            class="volume"
            type="range"
            min="0"
            max="100"
            :value="volumePercent"
            aria-label="音量"
            :disabled="!item"
            @input="setVolumeFromEvent"
          />
          <button
            v-if="item?.kind !== 'audio'"
            class="icon-btn"
            :disabled="!item"
            :aria-label="isFullscreen ? '退出全屏' : '全屏'"
            @click="toggleFullscreen"
          >
            <i :class="isFullscreen ? 'fa-solid fa-compress' : 'fa-solid fa-expand'"></i>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.player {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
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
    pointer-events: none;
    border-radius: inherit;
    background: linear-gradient(
      125deg,
      rgba(255, 255, 255, 0.28),
      transparent 26%,
      transparent 74%,
      rgba(255, 255, 255, 0.08)
    );
    mix-blend-mode: screen;
  }

  &.is-fullscreen {
    border-radius: 0;
    background: #000;
    backdrop-filter: none;
  }
}

.stage {
  position: relative;
  flex: 1;
  min-height: 280px;
  aspect-ratio: 16 / 9;
  background: $stage-bg;
  overflow: hidden;

  &.is-audio {
    aspect-ratio: 16 / 7;
    display: grid;
    place-items: center;
    background: $audio-bg;
  }
}

.media {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #000;
  cursor: pointer;

  .is-audio & {
    display: none;
  }
}

.empty {
  position: absolute;
  inset: 0;
  overflow: hidden;

  &__logo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      rgba(4, 8, 16, 0.05) 0%,
      rgba(4, 8, 16, 0.12) 55%,
      rgba(4, 8, 16, 0.72) 100%
    );
    pointer-events: none;
  }

  &__hint {
    position: absolute;
    left: 50%;
    bottom: 20px;
    transform: translateX(-50%);
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 16px;
    border-radius: $radius-pill;
    background: rgba(8, 13, 24, 0.55);
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
    backdrop-filter: blur(18px) saturate(160%);
    -webkit-backdrop-filter: blur(18px) saturate(160%);
    color: #f4f7ff;
    font-size: 13px;
    white-space: nowrap;
    max-width: calc(100% - 24px);
    overflow: hidden;
    text-overflow: ellipsis;

    i {
      color: $accent-strong;
    }
  }
}

.audio-stage {
  text-align: center;
  padding: 24px;

  &__disc {
    width: 132px;
    height: 132px;
    margin: 0 auto 18px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    font-size: 46px;
    color: $md-on-primary;
    background:
      radial-gradient(circle at 30% 25%, rgba(255, 255, 255, 0.75), transparent 42%),
      linear-gradient(135deg, $accent-strong, $accent 55%, $accent-warm);
    border: 1px solid rgba(255, 255, 255, 0.45);
    box-shadow:
      0 0 50px rgba(168, 199, 250, 0.4),
      inset 0 2px 10px rgba(255, 255, 255, 0.5);

    &.is-spinning {
      animation: spin 5s linear infinite;
    }
  }

  &__title {
    margin: 0 0 6px;
    font-size: 18px;
    font-weight: 600;
    word-break: break-word;
  }

  &__meta {
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: $text-muted;
    font-size: 13px;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(4, 8, 16, 0.35);
  backdrop-filter: blur(4px);

  &__card {
    position: relative;
    width: 88px;
    height: 88px;
    display: grid;
    place-items: center;
    border-radius: 26px;
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.28);
    box-shadow:
      0 18px 40px rgba(2, 6, 23, 0.45),
      inset 0 1px 0 rgba(255, 255, 255, 0.35);
    backdrop-filter: blur(18px) saturate(160%);
    -webkit-backdrop-filter: blur(18px) saturate(160%);
    animation: logo-pulse 1.6s ease-in-out infinite;

    img {
      width: 84px;
      height: 84px;
      border-radius: 20px;
      object-fit: cover;
      display: block;
      transform: scale(1.52);
      clip-path: inset(0 round 18px);
    }

    i {
      position: absolute;
      right: -7px;
      bottom: -7px;
      width: 30px;
      height: 30px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      font-size: 13px;
      color: $md-on-primary;
      background: linear-gradient(135deg, $accent-strong, $accent);
      border: 2px solid rgba(8, 13, 24, 0.85);
      box-shadow: 0 6px 16px rgba(2, 6, 23, 0.4);
    }
  }
}

@keyframes logo-pulse {
  0%,
  100% {
    transform: scale(1);
    box-shadow:
      0 18px 40px rgba(2, 6, 23, 0.45),
      inset 0 1px 0 rgba(255, 255, 255, 0.35);
  }
  50% {
    transform: scale(1.04);
    box-shadow:
      0 22px 52px rgba(109, 139, 255, 0.45),
      inset 0 1px 0 rgba(255, 255, 255, 0.45);
  }
}

.error-banner {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: $radius-md;
  font-size: 13px;
  color: $error-text;
  background: $error-surface;
  border: 1px solid $error-border;
  backdrop-filter: blur(18px);
}

.controls {
  padding: 14px 18px 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.04));
  border-top: 1px solid rgba(255, 255, 255, 0.14);

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 10px;
    flex-wrap: wrap;
  }

  &__left,
  &__right {
    display: flex;
    align-items: center;
    gap: 10px;
  }
}

.progress {
  position: relative;
  height: 18px;
  display: flex;
  align-items: center;

  &__track {
    position: absolute;
    left: 0;
    right: 0;
    height: 6px;
    border-radius: $radius-pill;
    background: rgba(255, 255, 255, 0.16);
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35);
    overflow: hidden;
  }

  &__buffered {
    position: absolute;
    inset: 0 auto 0 0;
    background: rgba(255, 255, 255, 0.2);
  }

  &__played {
    position: absolute;
    inset: 0 auto 0 0;
    background: linear-gradient(90deg, $accent, $accent-strong);
    box-shadow: 0 0 12px rgba(168, 199, 250, 0.65);
  }

  &__input {
    position: relative;
    z-index: 1;
    width: 100%;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;

    &:disabled {
      cursor: default;
    }

    &::-webkit-slider-thumb {
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #fff;
      border: 1px solid rgba(255, 255, 255, 0.7);
      box-shadow:
        0 2px 8px rgba(2, 6, 23, 0.5),
        0 0 10px rgba(168, 199, 250, 0.7);
    }

    &::-moz-range-thumb {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #fff;
      border: 1px solid rgba(255, 255, 255, 0.7);
      box-shadow: 0 2px 8px rgba(2, 6, 23, 0.5);
    }
  }
}

.icon-btn {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: $text-primary;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.06)),
    rgba(255, 255, 255, 0.06);
  border: 1px solid $border-subtle;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(14px) saturate(160%);
  transition:
    transform 0.18s $ease-ios,
    background 0.18s ease,
    border-color 0.18s ease;

  &:hover:not(:disabled) {
    border-color: $border-strong;
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: scale(0.94);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  &.primary {
    width: 46px;
    height: 46px;
    color: $md-on-primary;
    background:
      linear-gradient(160deg, rgba(255, 255, 255, 0.55), transparent 45%),
      linear-gradient(135deg, $accent-strong, $accent);
    border-color: rgba(255, 255, 255, 0.55);
    box-shadow:
      0 8px 22px rgba(168, 199, 250, 0.4),
      inset 0 1px 0 rgba(255, 255, 255, 0.65);
    font-size: 15px;
  }
}

.time {
  font-variant-numeric: tabular-nums;
  font-size: 13px;
  color: $text-muted;
  min-width: 92px;
}

.volume {
  width: 96px;
  accent-color: $accent;
  cursor: pointer;
}

.rate {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  height: 38px;
  border-radius: $radius-pill;
  border: 1px solid $border-subtle;
  background: rgba(255, 255, 255, 0.08);
  color: $text-muted;
  font-size: 12px;
  backdrop-filter: blur(14px);

  select {
    appearance: none;
    border: none;
    background: transparent;
    color: $text-primary;
    font-size: 13px;
    cursor: pointer;
    outline: none;

    option {
      background: $md-surface-container;
      color: $text-primary;
    }
  }
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

@media (max-width: 720px) {
  .stage {
    min-height: 200px;
  }

  .volume {
    width: 64px;
  }

  .controls__row {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
