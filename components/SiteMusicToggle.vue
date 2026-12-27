<template>
  <button
    type="button"
    class="sound"
    :aria-pressed="enabled"
    :aria-label="label"
    :title="label"
    @click="toggle"
  >
    <UIcon
      class="size-4"
      :name="enabled ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
      aria-hidden="true"
    />
  </button>
</template>

<script setup lang="ts">
const state = useSiteMusic()
const enabled = computed(() => state.value !== 'disabled')
const label = computed(() => {
  if (!enabled.value) return 'Включить музыку'
  return state.value === 'waiting' ? 'Запустить музыку' : 'Выключить музыку'
})

function toggle() {
  state.value = state.value === 'enabled' ? 'disabled' : 'enabled'
}
</script>

<style scoped>
.sound {
  position: fixed;
  right: max(20px, env(safe-area-inset-right));
  bottom: var(--orbit-bottom);
  translate: 0 var(--orbit-shift);
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  color: white;
  cursor: pointer;
}
.sound::before,
.sound .iconify {
  grid-area: 1 / 1;
}
.sound::before {
  content: '';
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #07101be6;
  border: 1px solid #a7c7e477;
}
.sound[aria-pressed='false'] {
  color: #aab7ca;
}
.sound:hover {
  color: #bcdcff;
}
.sound:hover::before {
  border-color: #bcdcff;
}
@media (prefers-reduced-motion: no-preference) {
  .sound {
    transition: color 0.2s, translate 220ms ease-out;
  }
  .sound::before {
    transition: border-color 0.2s;
  }
}
</style>
