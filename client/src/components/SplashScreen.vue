<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import BrandMark from './BrandMark.vue';
import { t } from '../lang';

const emit = defineEmits<{
  (e: 'done'): void;
}>();

const statuses = computed(() => [
  { icon: 'fa-solid fa-power-off', text: t('splash.status1') },
  { icon: 'fa-solid fa-film', text: t('splash.status2') },
  { icon: 'fa-solid fa-database', text: t('splash.status3') },
  { icon: 'fa-solid fa-wand-magic-sparkles', text: t('splash.status4') },
]);

const progress = ref(0);
const statusIndex = ref(0);
const leaving = ref(false);

const currentStatus = computed(() => statuses.value[statusIndex.value] ?? statuses.value[0]!);

let rafId = 0;
let startTime = 0;
let statusTimer: ReturnType<typeof setInterval> | undefined;
let finishTimer: ReturnType<typeof setTimeout> | undefined;
let leaveTimer: ReturnType<typeof setTimeout> | undefined;
const DURATION = 1650;

function tick(now: number) {
  if (!startTime) startTime = now;
  const elapsed = now - startTime;
  progress.value = Math.min(100, (elapsed / DURATION) * 100);
  if (elapsed < DURATION) {
    rafId = requestAnimationFrame(tick);
  }
}

function finish() {
  progress.value = 100;
  statusIndex.value = statuses.value.length - 1;
  leaving.value = true;
  leaveTimer = setTimeout(() => {
    emit('done');
  }, 520);
}

onMounted(() => {
  document.body.style.overflow = 'hidden';
  rafId = requestAnimationFrame(tick);
  statusTimer = setInterval(() => {
    statusIndex.value = Math.min(statusIndex.value + 1, statuses.value.length - 1);
  }, Math.round(DURATION / statuses.value.length));
  finishTimer = setTimeout(finish, DURATION + 140);
});

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  cancelAnimationFrame(rafId);
  if (statusTimer) clearInterval(statusTimer);
  if (finishTimer) clearTimeout(finishTimer);
  if (leaveTimer) clearTimeout(leaveTimer);
});
</script>

<template>
  <div
    class="splash"
    :class="{ 'is-leaving': leaving }"
    role="progressbar"
    :aria-label="t('splash.label')"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.round(progress)"
  >
    <div class="splash__backdrop" aria-hidden="true">
      <span class="blob blob--one"></span>
      <span class="blob blob--two"></span>
      <span class="blob blob--three"></span>
      <i class="fa-solid fa-play particle particle--1"></i>
      <i class="fa-solid fa-music particle particle--2"></i>
      <i class="fa-solid fa-film particle particle--3"></i>
      <i class="fa-solid fa-headphones particle particle--4"></i>
      <i class="fa-solid fa-star particle particle--5"></i>
      <i class="fa-solid fa-compact-disc particle particle--6"></i>
    </div>

    <div class="splash__content">
      <div class="splash__ring" aria-hidden="true"></div>

      <div class="mascot">
        <div class="mascot__glow" aria-hidden="true"></div>
        <div class="mascot__card">
          <img src="/Init.png" :alt="t('appName')" />
        </div>
        <div class="mascot__shadow" aria-hidden="true"></div>
        <span class="mascot__badge mascot__badge--top" aria-hidden="true">
          <i class="fa-solid fa-headphones"></i>
        </span>
        <span class="mascot__badge mascot__badge--bottom" aria-hidden="true">
          <i class="fa-solid fa-music"></i>
        </span>
      </div>

      <div class="splash__brand">
        <BrandMark />
        <div>
          <h1>MultiWebMedia</h1>
          <p>{{ t('tagline') }}</p>
        </div>
      </div>

      <div class="splash__status">
        <i :class="currentStatus.icon"></i>
        <span>{{ currentStatus.text }}</span>
      </div>

      <div class="splash__progress">
        <div class="splash__track">
          <div class="splash__fill" :style="{ width: `${progress}%` }"></div>
        </div>
        <span class="splash__percent">{{ Math.round(progress) }}%</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.splash {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  padding: 24px 16px;
  overflow: hidden;
  background: var(--mwm-body-bg);
  background-color: $bg-deep;
  opacity: 1;
  transform: scale(1);
  transition:
    opacity 0.5s ease,
    transform 0.5s $ease-ios,
    visibility 0.5s ease;

  &.is-leaving {
    opacity: 0;
    visibility: hidden;
    transform: scale(1.03);
    pointer-events: none;
  }

  &__backdrop {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  &__content {
    position: relative;
    z-index: 1;
    width: min(420px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }

  &__ring {
    position: absolute;
    top: 50%;
    left: 50%;
    width: min(520px, 110vw);
    aspect-ratio: 1;
    transform: translate(-50%, -58%);
    border-radius: 50%;
    background:
      radial-gradient(circle, rgba(168, 199, 250, 0.2) 0%, transparent 62%),
      conic-gradient(
        from 0deg,
        transparent 0deg,
        rgba(168, 199, 250, 0.35) 80deg,
        transparent 160deg,
        rgba(255, 181, 154, 0.28) 250deg,
        transparent 330deg
      );
    mask: radial-gradient(circle, transparent 58%, #000 59%, #000 62%, transparent 63%);
    -webkit-mask: radial-gradient(circle, transparent 58%, #000 59%, #000 62%, transparent 63%);
    animation: slow-spin 18s linear infinite;
    pointer-events: none;
  }

  &__brand {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 2px;

    h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: 0.02em;
      line-height: 1.15;
    }

    p {
      margin: 3px 0 0;
      color: $text-muted;
      font-size: 12px;
      letter-spacing: 0.04em;
    }

    :deep(.brand-mark) {
      width: 44px;
      height: 44px;
      border-radius: 15px;
    }
  }

  &__status {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 22px;
    color: $text-muted;
    font-size: 13px;
    letter-spacing: 0.02em;

    i {
      color: $accent;
      font-size: 12px;
    }
  }

  &__progress {
    width: min(300px, 100%);
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &__track {
    position: relative;
    flex: 1;
    height: 8px;
    overflow: hidden;
    border-radius: $radius-pill;
    background: var(--mwm-border-subtle);
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.25);
  }

  &__fill {
    position: relative;
    height: 100%;
    overflow: hidden;
    border-radius: inherit;
    background: linear-gradient(90deg, $accent, $accent-strong 55%, $accent-warm);
    box-shadow: 0 0 14px rgba(168, 199, 250, 0.55);
    transition: width 0.08s linear;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        110deg,
        transparent 20%,
        rgba(255, 255, 255, 0.6) 48%,
        transparent 72%
      );
      transform: translateX(-100%);
      animation: shimmer 1.3s ease-in-out infinite;
    }
  }

  &__percent {
    width: 38px;
    text-align: right;
    color: $text-muted;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
}

.mascot {
  position: relative;
  display: flex;
  justify-content: center;
  margin-bottom: 6px;

  &__glow {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 280px;
    height: 280px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    background: radial-gradient(circle, rgba(168, 199, 250, 0.32), transparent 68%);
    filter: blur(6px);
    animation: glow-pulse 3.2s ease-in-out infinite;
    pointer-events: none;
  }

  &__card {
    position: relative;
    width: min(270px, 72vw);
    height: clamp(230px, 42vh, 360px);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 30px;
    border: 1px solid rgba(255, 255, 255, 0.65);
    background: #ffffff;
    box-shadow:
      0 26px 60px rgba(2, 6, 23, 0.38),
      0 0 0 6px rgba(255, 255, 255, 0.08),
      inset 0 1px 0 #fff;
    animation: mascot-float 3.4s ease-in-out infinite;

    img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: contain;
      object-position: center;
      user-select: none;
      -webkit-user-drag: none;
    }
  }

  &__shadow {
    position: absolute;
    bottom: -18px;
    left: 50%;
    width: min(190px, 52vw);
    height: 22px;
    transform: translateX(-50%);
    border-radius: 50%;
    background: radial-gradient(ellipse, rgba(2, 6, 23, 0.45), transparent 70%);
    filter: blur(4px);
    animation: shadow-pulse 3.4s ease-in-out infinite;
    pointer-events: none;
  }

  &__badge {
    position: absolute;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    color: $md-on-primary;
    background:
      linear-gradient(160deg, rgba(255, 255, 255, 0.55), transparent 48%),
      linear-gradient(135deg, $accent-strong, $accent);
    border: 1px solid rgba(255, 255, 255, 0.5);
    box-shadow:
      0 8px 20px rgba(168, 199, 250, 0.35),
      inset 0 1px 0 rgba(255, 255, 255, 0.6);
    font-size: 14px;
    backdrop-filter: blur(10px);

    &--top {
      top: 10%;
      right: -6px;
      animation: badge-bob 2.8s ease-in-out infinite;
    }

    &--bottom {
      bottom: 18%;
      left: -8px;
      color: $md-on-primary;
      background:
        linear-gradient(160deg, rgba(255, 255, 255, 0.55), transparent 48%),
        linear-gradient(135deg, #ffc2ab, $accent-warm);
      animation: badge-bob 2.8s ease-in-out 0.6s infinite;
    }
  }
}

.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(70px);
  opacity: 0.75;
  animation: blob-drift 12s ease-in-out infinite alternate;

  &--one {
    top: -12%;
    left: -8%;
    width: 340px;
    height: 340px;
    background: rgba(120, 166, 255, 0.4);
  }

  &--two {
    top: 12%;
    right: -10%;
    width: 300px;
    height: 300px;
    background: rgba(255, 163, 128, 0.3);
    animation-delay: -4s;
  }

  &--three {
    bottom: -16%;
    left: 32%;
    width: 360px;
    height: 360px;
    background: rgba(110, 214, 163, 0.24);
    animation-delay: -7s;
  }
}

.particle {
  position: absolute;
  color: $accent-strong;
  opacity: 0.55;
  filter: drop-shadow(0 0 12px rgba(168, 199, 250, 0.55));
  animation: particle-float 5s ease-in-out infinite;

  &--1 {
    top: 16%;
    left: 14%;
    font-size: 16px;
  }

  &--2 {
    top: 22%;
    right: 16%;
    font-size: 20px;
    color: $accent-warm;
    animation-delay: -1.2s;
  }

  &--3 {
    bottom: 22%;
    left: 12%;
    font-size: 18px;
    animation-delay: -2.4s;
  }

  &--4 {
    bottom: 16%;
    right: 14%;
    font-size: 22px;
    color: $accent-warm;
    animation-delay: -3.1s;
  }

  &--5 {
    top: 8%;
    left: 46%;
    font-size: 11px;
    animation-delay: -0.6s;
  }

  &--6 {
    top: 54%;
    right: 8%;
    font-size: 13px;
    animation-delay: -2s;
  }
}

@keyframes mascot-float {
  0%,
  100% {
    transform: translateY(0) rotate(-1.2deg);
  }
  50% {
    transform: translateY(-12px) rotate(1.2deg);
  }
}

@keyframes shadow-pulse {
  0%,
  100% {
    transform: translateX(-50%) scaleX(1);
    opacity: 0.8;
  }
  50% {
    transform: translateX(-50%) scaleX(0.82);
    opacity: 0.5;
  }
}

@keyframes badge-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-7px);
  }
}

@keyframes glow-pulse {
  0%,
  100% {
    opacity: 0.65;
    transform: translate(-50%, -50%) scale(1);
  }
  50% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.08);
  }
}

@keyframes slow-spin {
  to {
    transform: translate(-50%, -58%) rotate(360deg);
  }
}

@keyframes shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(160%);
  }
}

@keyframes blob-drift {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(28px, -22px, 0) scale(1.08);
  }
}

@keyframes particle-float {
  0%,
  100% {
    transform: translateY(0) rotate(-6deg);
    opacity: 0.45;
  }
  50% {
    transform: translateY(-14px) rotate(8deg);
    opacity: 0.8;
  }
}

@media (max-width: 560px) {
  .splash__content {
    gap: 11px;
  }

  .mascot__card {
    height: clamp(200px, 38vh, 300px);
    border-radius: 24px;
  }

  .mascot__badge {
    width: 32px;
    height: 32px;
    font-size: 12px;
  }

  .particle--1,
  .particle--3 {
    left: 6%;
  }

  .particle--2,
  .particle--6 {
    right: 6%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .splash__ring,
  .mascot__card,
  .mascot__shadow,
  .mascot__glow,
  .mascot__badge,
  .blob,
  .particle,
  .splash__fill::after {
    animation: none !important;
  }
}
</style>
