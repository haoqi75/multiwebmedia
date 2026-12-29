<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { MediaItem } from '../types';
import { t } from '../lang';

const props = defineProps<{
  item: MediaItem | null;
}>();

const emit = defineEmits<{
  (e: 'ended'): void;
  (e: 'started'): void;
}>();

let startedReported = false;
const uploadCache = new Map<string, string>();
let loadSeq = 0;
let transcodePendingFor: string | null = null;
let pendingTranscodeSeek: number | null = null;
let durationProbeFor: string | null = null;
let pendingPlay = false;
let readinessTimer: ReturnType<typeof setTimeout> | undefined;
let hasAudioTrack: boolean | null | undefined;

type ExtendedVideoElement = HTMLVideoElement & {
  webkitVideoDecodedByteCount?: number;
  webkitAudioDecodedByteCount?: number;
  mozHasAudio?: boolean;
  audioTracks?: { length: number };
  captureStream?: () => MediaStream;
};

const playerShell = ref<HTMLElement | null>(null);
const mediaEl = ref<HTMLVideoElement | null>(null);
const videoEl = ref<HTMLVideoElement | null>(null);
const resolvedSrc = ref('');
const usingTranscode = ref(false);
const transcodeBase = ref(0);

const playing = ref(false);
const waiting = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const probedDuration = ref(0);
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

function clearReadinessTimer() {
  if (readinessTimer !== undefined) {
    clearTimeout(readinessTimer);
    readinessTimer = undefined;
  }
}

function resetState() {
  startedReported = false;
  pendingPlay = false;
  hasAudioTrack = undefined;
  clearReadinessTimer();
  playing.value = false;
  waiting.value = false;
  currentTime.value = 0;
  duration.value = 0;
  probedDuration.value = 0;
  durationProbeFor = null;
  buffered.value = 0;
  errorMessage.value = '';
}

async function ensureDurationProbe(item: MediaItem, uploadId?: string) {
  if (probedDuration.value > 0 || durationProbeFor === item.id) return;
  let query: string;
  if (item.source === 'local') {
    if (!uploadId) return;
    query = `id=${encodeURIComponent(uploadId)}`;
  } else {
    const origin = item.origin ?? item.src;
    if (!/^https?:/i.test(origin)) return;
    query = `url=${encodeURIComponent(origin)}`;
  }
  durationProbeFor = item.id;
  try {
    const response = await fetch(`/api/media/info?${query}`);
    if (!response.ok) return;
    const data = (await response.json()) as { duration?: unknown };
    if (props.item?.id !== item.id) return;
    if (typeof data.duration === 'number' && Number.isFinite(data.duration) && data.duration > 0) {
      probedDuration.value = data.duration;
      const el = mediaEl.value;
      if (el) syncDuration(el);
      else duration.value = data.duration;
    }
  } catch {
    // Duration probing is best-effort; keep whatever the media element reported.
  }
}

function syncDuration(el: HTMLVideoElement) {
  const base = usingTranscode.value ? transcodeBase.value : 0;
  const mediaDuration = el.duration;
  if (
    probedDuration.value > 0 &&
    (usingTranscode.value || !Number.isFinite(mediaDuration) || mediaDuration <= 0)
  ) {
    duration.value = probedDuration.value;
    return;
  }
  if (Number.isFinite(mediaDuration) && mediaDuration > 0) {
    duration.value = base + mediaDuration;
    return;
  }
  if (probedDuration.value > 0) {
    duration.value = probedDuration.value;
  }
  // Keep the last known valid duration while the stream is still loading.
}

function detectAudioTrack(el: ExtendedVideoElement): boolean | null {
  if (typeof el.mozHasAudio === 'boolean') return el.mozHasAudio;
  if (el.audioTracks && typeof el.audioTracks.length === 'number') {
    return el.audioTracks.length > 0;
  }
  if (typeof el.captureStream === 'function') {
    try {
      const stream = el.captureStream();
      const hasAudio = stream.getAudioTracks().length > 0;
      for (const track of stream.getTracks()) track.stop();
      return hasAudio;
    } catch {
      return null;
    }
  }
  return null;
}

function isMediaReadyToPlay(el: HTMLVideoElement, item: MediaItem): boolean {
  if (el.readyState < 2) return false;
  if (item.kind === 'audio') return true;
  if (el.videoWidth <= 0 || el.videoHeight <= 0) return false;

  const extended = el as ExtendedVideoElement;
  if (
    typeof extended.webkitVideoDecodedByteCount === 'number' &&
    extended.webkitVideoDecodedByteCount <= 0
  ) {
    return false;
  }
  if (hasAudioTrack === undefined || hasAudioTrack === null) {
    hasAudioTrack = detectAudioTrack(extended);
  }
  if (
    hasAudioTrack === true &&
    typeof extended.webkitAudioDecodedByteCount === 'number' &&
    extended.webkitAudioDecodedByteCount <= 0
  ) {
    return false;
  }
  return true;
}

function scheduleReadinessCheck() {
  if (readinessTimer !== undefined || !pendingPlay) return;
  readinessTimer = setTimeout(() => {
    readinessTimer = undefined;
    const el = mediaEl.value;
    const item = props.item;
    if (!pendingPlay || !el || !item) return;
    if (isMediaReadyToPlay(el, item)) {
      requestPlayback();
    } else {
      scheduleReadinessCheck();
    }
  }, 50);
}

function requestPlayback() {
  const el = mediaEl.value;
  const item = props.item;
  if (!el || !item) return;
  if (!isMediaReadyToPlay(el, item)) {
    pendingPlay = true;
    waiting.value = true;
    if (el.networkState === HTMLMediaElement.NETWORK_EMPTY) {
      el.load();
    }
    scheduleReadinessCheck();
    return;
  }
  clearReadinessTimer();
  pendingPlay = false;
  void el.play().catch(() => {
    pendingPlay = false;
    waiting.value = false;
    playing.value = false;
  });
}

function onMediaReady() {
  const el = mediaEl.value;
  const item = props.item;
  if (!el || !item) return;
  if (!pendingPlay) {
    if (el.paused && el.readyState >= 2 && waiting.value) waiting.value = false;
    return;
  }
  if (isMediaReadyToPlay(el, item)) {
    requestPlayback();
  } else {
    scheduleReadinessCheck();
  }
}

async function applySource(src: string, autoplay: boolean) {
  const seq = ++loadSeq;
  pendingPlay = autoplay;
  hasAudioTrack = undefined;
  clearReadinessTimer();
  resolvedSrc.value = src;
  await nextTick();
  if (seq !== loadSeq) return;
  bindEl();
  const el = mediaEl.value;
  if (!el) return;
  el.volume = volume.value;
  el.muted = muted.value;
  el.playbackRate = playbackRate.value;
  el.load();
  if (pendingPlay) {
    waiting.value = true;
    scheduleReadinessCheck();
  }
  if (el.readyState >= 2) {
    onMediaReady();
  }
}

function clearSource() {
  loadSeq++;
  resolvedSrc.value = '';
  usingTranscode.value = false;
  transcodeBase.value = 0;
  pendingTranscodeSeek = null;
  transcodePendingFor = null;
  const el = mediaEl.value;
  if (el) {
    el.pause();
    el.removeAttribute('src');
    el.load();
  }
  resetState();
}

async function responseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (data.error) return String(data.error);
  } catch {
    // Response was not JSON.
  }
  return t('playerControls.requestFailed', { status: response.status });
}

async function uploadLocalForTranscode(item: MediaItem): Promise<string> {
  const cached = uploadCache.get(item.id);
  if (cached) return cached;

  let body: Blob;
  if (item.file) {
    body = item.file;
  } else {
    const source = await fetch(item.src);
    if (!source.ok) throw new Error(t('playerControls.readLocalFailed'));
    body = await source.blob();
  }

  const upload = await fetch('/api/transcode/upload', {
    method: 'POST',
    headers: { 'content-type': body.type || 'application/octet-stream' },
    body,
  });
  if (!upload.ok) throw new Error(await responseError(upload));
  const data = (await upload.json()) as { id?: unknown };
  if (typeof data.id !== 'string') throw new Error(t('playerControls.uploadFailed'));
  uploadCache.set(item.id, data.id);
  return data.id;
}

async function startTranscode(item: MediaItem, startAt = 0, autoplay = true) {
  if (transcodePendingFor === item.id) return;
  transcodePendingFor = item.id;
  pendingPlay = false;
  clearReadinessTimer();
  const currentEl = mediaEl.value;
  if (currentEl) currentEl.pause();
  waiting.value = true;
  errorMessage.value = '';
  pendingTranscodeSeek = null;
  try {
    let url: string;
    let uploadId: string | undefined;
    if (item.source === 'local') {
      uploadId = await uploadLocalForTranscode(item);
      url = `/api/transcode?id=${encodeURIComponent(uploadId)}`;
    } else {
      const origin = item.origin ?? item.src;
      url = `/api/transcode?url=${encodeURIComponent(origin)}`;
    }
    if (props.item?.id !== item.id) return;
    if (startAt > 0) url += `&start=${startAt.toFixed(3)}`;
    usingTranscode.value = true;
    transcodeBase.value = startAt;
    currentTime.value = startAt;
    buffered.value = 0;
    void ensureDurationProbe(item, uploadId);
    await applySource(url, autoplay);
  } catch (error) {
    if (props.item?.id !== item.id) return;
    usingTranscode.value = false;
    waiting.value = false;
    errorMessage.value = error instanceof Error ? error.message : t('playerControls.transcodeUnavailable');
  } finally {
    if (transcodePendingFor === item.id) transcodePendingFor = null;
  }
}

async function loadItem(item: MediaItem) {
  resetState();
  usingTranscode.value = false;
  transcodeBase.value = 0;
  pendingTranscodeSeek = null;
  await applySource(item.src, true);
}

watch(
  () => props.item,
  (item) => {
    if (item) {
      void loadItem(item);
    } else {
      clearSource();
    }
  },
  { immediate: true },
);

function togglePlay() {
  const el = mediaEl.value;
  if (!el || !props.item) return;
  if (el.paused) {
    requestPlayback();
  } else {
    pendingPlay = false;
    clearReadinessTimer();
    el.pause();
  }
}

function onPlay() {
  pendingPlay = false;
  playing.value = true;
  errorMessage.value = '';
  if (!startedReported) {
    startedReported = true;
    emit('started');
  }
}

function onPause() {
  playing.value = false;
  if (!pendingPlay && !transcodePendingFor) waiting.value = false;
}

function onWaiting() {
  waiting.value = true;
}

function onPlaying() {
  pendingPlay = false;
  clearReadinessTimer();
  waiting.value = false;
  playing.value = true;
  errorMessage.value = '';
}

function syncTimeline() {
  const el = mediaEl.value;
  if (!el) return;
  const base = usingTranscode.value ? transcodeBase.value : 0;
  currentTime.value = base + el.currentTime;
  syncDuration(el);
  if (el.buffered.length > 0) {
    buffered.value = base + el.buffered.end(el.buffered.length - 1);
  }
}

function maybeProbeDuration(el: HTMLVideoElement) {
  const item = props.item;
  if (!item || probedDuration.value > 0 || duration.value > 0) return;
  if (!Number.isFinite(el.duration) || el.duration <= 0) {
    void ensureDurationProbe(item, uploadCache.get(item.id));
  }
}

function onTimeUpdate() {
  syncTimeline();
}

function onDurationChange() {
  const el = mediaEl.value;
  if (!el) return;
  syncDuration(el);
  maybeProbeDuration(el);
}

function onLoadedMetadata() {
  const el = mediaEl.value;
  if (!el) return;
  syncDuration(el);
  maybeProbeDuration(el);
  const item = props.item;
  if (!item) return;
  if (item.kind === 'video' && hasAudioTrack === undefined) {
    hasAudioTrack = detectAudioTrack(el as ExtendedVideoElement);
  }
  if (
    item.kind === 'video' &&
    !usingTranscode.value &&
    (el.videoWidth === 0 || el.videoHeight === 0) &&
    transcodePendingFor !== item.id
  ) {
    startTranscode(item, 0, true).catch(() => undefined);
  }
}

function onEnded() {
  pendingPlay = false;
  clearReadinessTimer();
  playing.value = false;
  emit('ended');
}

function onError() {
  const item = props.item;
  if (!item) return;
  if (!usingTranscode.value && transcodePendingFor !== item.id) {
    pendingPlay = false;
    clearReadinessTimer();
    void startTranscode(item, transcodeBase.value, true);
    return;
  }
  pendingPlay = false;
  clearReadinessTimer();
  waiting.value = false;
  playing.value = false;
  errorMessage.value = usingTranscode.value
    ? t('playerControls.transcodeError')
    : t('playerControls.loadError');
}

function isRelativeTimeSeekable(el: HTMLVideoElement, relative: number): boolean {
  if (relative < 0) return false;
  for (let index = 0; index < el.seekable.length; index += 1) {
    if (relative >= el.seekable.start(index) && relative <= el.seekable.end(index)) {
      return true;
    }
  }
  return false;
}

function seekFromEvent(event: Event) {
  const el = mediaEl.value;
  const input = event.target as HTMLInputElement;
  if (!el || !duration.value) return;
  const next = Number(input.value);
  if (!Number.isFinite(next)) return;
  currentTime.value = next;
  if (usingTranscode.value) {
    const relative = next - transcodeBase.value;
    if (isRelativeTimeSeekable(el, relative)) {
      pendingTranscodeSeek = null;
      el.currentTime = relative;
    } else {
      pendingTranscodeSeek = next;
    }
    return;
  }
  el.currentTime = next;
}

function onSeekCommit() {
  const item = props.item;
  const el = mediaEl.value;
  if (!item || !usingTranscode.value || pendingTranscodeSeek === null) return;
  const target = pendingTranscodeSeek;
  pendingTranscodeSeek = null;
  const shouldPlay = el ? !el.paused : true;
  void startTranscode(item, target, shouldPlay);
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
  clearReadinessTimer();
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
        preload="auto"
        playsinline
        :src="resolvedSrc || undefined"
        @click="togglePlay"
        @play="onPlay"
        @pause="onPause"
        @playing="onPlaying"
        @waiting="onWaiting"
        @loadeddata="onMediaReady"
        @canplay="onMediaReady"
        @progress="onMediaReady"
        @timeupdate="onTimeUpdate"
        @loadedmetadata="onLoadedMetadata"
        @durationchange="onDurationChange"
        @ended="onEnded"
        @error="onError"
      ></video>

      <div v-if="!item" class="empty">
        <img class="empty__logo" src="/logo.jpg" :alt="t('appName')" />
        <div class="empty__overlay"></div>
        <p class="empty__hint">
          <i class="fa-solid fa-circle-plus"></i>
          {{ t('playerControls.emptyHint') }}
        </p>
      </div>

      <div v-else-if="item.kind === 'audio'" class="audio-stage">
        <div class="audio-stage__disc" :class="{ 'is-spinning': playing }">
          <i class="fa-solid fa-music"></i>
        </div>
        <p class="audio-stage__title">{{ item.title }}</p>
        <p class="audio-stage__meta">
          <i class="fa-solid fa-headphones"></i>
          {{ t('playerControls.audioMeta', { source: item.source === 'local' ? t('playerControls.localFile') : t('playerControls.networkStream') }) }}
        </p>
      </div>

      <div v-if="waiting && item" class="loading-overlay" :aria-label="t('playerControls.buffering')">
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
          :aria-label="t('playerControls.progress')"
          @input="seekFromEvent"
          @change="onSeekCommit"
        />
      </div>

      <div class="controls__row">
        <div class="controls__left">
          <button class="icon-btn primary" :disabled="!item" :aria-label="t('playerControls.playPause')" @click="togglePlay">
            <i :class="playing ? 'fa-solid fa-pause' : 'fa-solid fa-play'"></i>
          </button>
          <span class="time">{{ timeLabel }}</span>
        </div>

        <div class="controls__right">
          <label class="rate">
            <span class="sr-only">{{ t('playerControls.rate') }}</span>
            <i class="fa-solid fa-gauge-high"></i>
            <select :value="playbackRate" :disabled="!item" :aria-label="t('playerControls.rate')" @change="changeRate">
              <option v-for="rate in [0.5, 0.75, 1, 1.25, 1.5, 2]" :key="rate" :value="rate">
                {{ rate }}x
              </option>
            </select>
          </label>

          <button class="icon-btn" :disabled="!item" :aria-label="muted ? t('playerControls.unmute') : t('playerControls.mute')" @click="toggleMute">
            <i :class="volumeIcon"></i>
          </button>
          <input
            class="volume"
            type="range"
            min="0"
            max="100"
            :value="volumePercent"
            :aria-label="t('playerControls.volume')"
            :disabled="!item"
            @input="setVolumeFromEvent"
          />
          <button
            v-if="item?.kind !== 'audio'"
            class="icon-btn"
            :disabled="!item"
            :aria-label="isFullscreen ? t('playerControls.exitFullscreen') : t('playerControls.fullscreen')"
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
