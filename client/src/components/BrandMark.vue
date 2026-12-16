<template>
  <span class="brand-mark">
    <img src="/icon.png" alt="MultiWebMedia" />
  </span>
</template>

<style scoped lang="scss">
@use '../styles/variables' as *;

.brand-mark {
  width: 50px;
  height: 50px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 17px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: linear-gradient(135deg, #7bd3e8, #6c7fd6 55%, #ff9b86);
  box-shadow:
    0 12px 30px rgba(168, 199, 250, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.65);

  img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
    transform: scale(1.55);
  }
}
</style>
