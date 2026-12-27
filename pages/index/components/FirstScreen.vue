<template>
  <section class="hero" aria-labelledby="name">
    <OrbitSky />
    <LayoutHeader home />
    <div class="intro">
      <h1 id="name">Андрей Шушунов</h1>
      <p>То, что не было зафиксировано&nbsp;— исчезает быстрее.</p>
      <a class="cta" href="#tools">
        Открыть инструменты
        <span
          ><UIcon class="arrow" name="i-lucide-arrow-down" aria-hidden="true"
        /></span>
      </a>
    </div>
    <div class="foot">
      <span class="tags">engineering · systems · products · craft · time</span>
      <button
        type="button"
        class="sound"
        :aria-pressed="playing"
        :aria-label="soundLabel"
        :title="soundLabel"
        @click="toggleSound"
      >
        <UIcon
          class="icon"
          :name="playing ? 'i-lucide-volume-2' : 'i-lucide-volume-x'"
          aria-hidden="true"
        />
      </button>
    </div>
    <audio
      ref="music"
      src="/orbit/Deep-Orbit.mp3"
      preload="auto"
      loop
      @playing="playing = true"
      @pause="playing = false"
    />
  </section>
</template>

<script setup lang="ts">
  import OrbitSky from './OrbitSky.vue'

  const music = ref<HTMLAudioElement>()
  const playing = ref(false)
  const soundLabel = computed(() =>
    playing.value ? 'Выключить музыку' : 'Включить музыку'
  )
  let wantsMusic = true
  let events: AbortController | undefined

  function playMusic() {
    const audio = music.value
    if (!audio || !audio.paused || document.hidden) {
      return
    }
    // Если браузер ограничивает автозапуск, повторяем попытку при первом действии.
    audio.play().catch(() => {
      playing.value = !audio.paused
    })
  }

  function toggleSound() {
    wantsMusic = !playing.value
    if (wantsMusic) {
      playMusic()
    } else {
      music.value?.pause()
    }
  }

  function startOnInteraction(event: Event) {
    if (event.target instanceof Element && event.target.closest('.sound')) {
      return
    }
    if (event instanceof KeyboardEvent && event.key === 'Tab') {
      return
    }
    if (wantsMusic) {
      playMusic()
    }
  }

  onMounted(() => {
    const audio = music.value
    if (!audio) {
      return
    }
    audio.volume = 0.32
    events = new AbortController()
    const { signal } = events
    for (const type of ['pointerdown', 'click', 'keydown']) {
      document.addEventListener(type, startOnInteraction, {
        capture: true,
        signal,
      })
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          audio.pause()
        } else if (wantsMusic) {
          playMusic()
        }
      },
      { signal }
    )
    playMusic()
  })

  onBeforeUnmount(() => {
    events?.abort()
    music.value?.pause()
  })
</script>

<style scoped>
  .hero {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    background: #07101b;
    color: white;
    height: 100vh;
    height: 100dvh;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding: 0 6.1vw;
  }
  .foot {
    display: flex;
    align-items: center;
  }
  .intro {
    position: relative;
    align-self: center;
    justify-self: start;
    margin-bottom: 12dvh;
  }
  h1 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 500;
    line-height: 1.18;
    letter-spacing: -0.025em;
    font-size: clamp(36px, 4.2vw, 60px);
    text-shadow: 0 0 32px #ffffff1f;
  }
  p {
    margin: 4px 0 clamp(24px, 3.8dvh, 36px);
    font: 500 clamp(16px, 1.25vw, 19px) / 1.45 var(--font-sans);
    letter-spacing: -0.012em;
    color: #d5deea;
    text-wrap: balance;
  }
  .cta {
    display: inline-flex;
    align-items: center;
    gap: 18px;
    min-height: 48px;
    padding: 0 15px 0 19px;
    color: #f0f6ff;
    background: #0d192a80;
    border: 1px solid #a7c7e477;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
    transition:
      background 0.2s,
      border-color 0.2s;
  }
  .cta:hover,
  .cta:focus-visible {
    background: #29425e99;
    border-color: #c3e1ff;
    text-decoration: none;
  }
  .cta span {
    display: grid;
    place-items: center;
    border-left: 1px solid #a7c7e44d;
    padding-left: 14px;
    height: 22px;
    color: #bcdcff;
  }
  .cta .arrow {
    width: 18px;
    height: 18px;
    transition: transform 0.2s;
  }
  .cta:hover svg {
    transform: translateY(2px);
  }

  .sound {
    flex: none;
    margin-left: auto;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    pointer-events: auto;
    border-radius: 6px;
    color: #e1f1ff;
    transition: color 0.2s;
  }
  .sound[aria-pressed='false'] {
    color: #aab7ca;
  }
  .sound:hover,
  .sound:focus-visible {
    color: white;
  }
  .sound .icon {
    width: 20px;
    height: 20px;
  }
  @media (prefers-reduced-motion: reduce) {
    .cta,
    .cta .arrow,
    .sound {
      transition: none;
    }
    .cta:hover svg {
      transform: none;
    }
  }
  .foot {
    gap: 12px;
    padding-bottom: clamp(16px, 4.7dvh, 52px);
    justify-content: space-between;
  }
  .tags {
    font:
      14px/1.5 'IBM Plex Mono',
      Consolas,
      monospace;
    color: #d8e4f0;
  }
  @media (max-width: 900px) {
    .hero {
      padding: 0 24px;
    }
    .intro {
      align-self: start;
      margin: clamp(48px, 8dvh, 96px) 0 0;
    }
    h1 {
      font-size: clamp(28px, 7.7vw, 42px);
      max-width: 12ch;
    }
    p {
      font-size: 15px;
      max-width: 310px;
      margin: 5px 0 24px;
    }
    .cta {
      font-size: 14px;
      min-height: 46px;
      gap: 14px;
      padding: 0 16px;
    }
    .foot {
      padding-bottom: clamp(12px, 3dvh, 32px);
    }
    .tags {
      font-size: clamp(10px, 2.9vw, 13px);
      letter-spacing: -0.01em;
      text-wrap: balance;
    }
  }
  @media (max-width: 1100px) and (min-width: 901px) {
    .tags {
      font-size: 12px;
    }
  }
  @media (max-height: 540px) and (orientation: landscape) {
    .hero {
      padding: 0 5vw;
    }
    .intro {
      margin: 0;
      align-self: center;
    }
    .tags {
      display: none;
    }
    .cta {
      min-height: 40px;
      font-size: 14px;
    }
    .foot {
      padding-bottom: 6px;
    }
    h1 {
      font-size: clamp(24px, 4vw, 36px);
      max-width: none;
    }
    p {
      margin: 4px 0 16px;
      font-size: 14px;
    }
  }
  @media (max-width: 900px) and (min-height: 541px) and (orientation: landscape) {
    .intro {
      align-self: center;
      margin: 0 0 3dvh;
    }
    .tags {
      display: none;
    }
  }
  @media (max-height: 360px) and (orientation: landscape) {
    .foot {
      padding-bottom: 2px;
    }
    h1 {
      font-size: clamp(22px, 4vw, 30px);
    }
    p {
      margin: 3px 0 12px;
      font-size: 14px;
    }
  }
  @media (min-width: 901px) and (max-aspect-ratio: 4/3) {
    h1 {
      font-size: 4vw;
    }
  }
  @media (min-width: 600px) and (max-width: 900px) and (min-height: 541px) {
    h1 {
      max-width: none;
      font-size: 4.7vw;
    }
    p {
      max-width: 470px;
      font-size: 15px;
    }
  }
  @media (max-width: 365px) {
    .tags {
      font-size: 11px;
    }
    p {
      font-size: 14px;
    }
  }

  @media (max-width: 1120px) {
    .foot {
      padding-bottom: max(3dvh, var(--cookie-space, 0px));
    }
  }
  @media (max-height: 540px) and (orientation: landscape) {
    .foot {
      padding-bottom: max(6px, var(--cookie-space, 0px));
    }
    .sound {
      position: absolute;
      top: 4px;
      right: 5vw;
    }
  }
</style>
