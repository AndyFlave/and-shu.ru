<template>
  <audio
    ref="music"
    src="/orbit/Deep-Orbit.mp3"
    preload="auto"
    loop
    @playing="state = 'enabled'"
  />
</template>

<script setup lang="ts">
const state = useSiteMusic()
const music = ref<HTMLAudioElement>()
let events: AbortController | undefined

function syncPlayback() {
  const audio = music.value
  if (!audio) return

  if (state.value === 'disabled' || document.hidden) {
    audio.pause()
    return
  }
  if (!audio.paused) return

  audio.play().catch((error: unknown) => {
    if (state.value === 'disabled' || !audio.paused) return
    if (error instanceof DOMException && error.name === 'AbortError') return

    state.value = 'waiting'
  })
}

function startOnInteraction(event: Event) {
  if (event.target instanceof Element && event.target.closest('.sound')) return
  if (event instanceof KeyboardEvent && event.key === 'Tab') return

  syncPlayback()
}

watch(state, (value) => {
  if (value !== 'waiting') syncPlayback()
}, { flush: 'sync' })

onMounted(() => {
  if (!music.value) return
  music.value.volume = 0.32
  events = new AbortController()
  const { signal } = events
  for (const type of ['pointerdown', 'click', 'keydown']) {
    document.addEventListener(type, startOnInteraction, { capture: true, signal })
  }
  document.addEventListener('visibilitychange', syncPlayback, { signal })
  syncPlayback()
})

onBeforeUnmount(() => {
  events?.abort()
  music.value?.pause()
})
</script>
