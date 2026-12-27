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
    <span class="tags">engineering · systems · products · craft · time</span>
  </section>
</template>

<script setup lang="ts">
  import OrbitSky from './OrbitSky.vue'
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
    padding-inline: var(--page-gutter);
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

  @media (prefers-reduced-motion: no-preference) {
    .intro,
    .tags {
      animation: reveal-text 320ms ease-out;
    }
    .tags {
      transition: translate 220ms ease-out;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .cta,
    .cta .arrow {
      transition: none;
    }
    .cta:hover svg {
      transform: none;
    }
  }
  .tags {
    display: flex;
    align-items: center;
    margin-right: var(--sound-clearance);
    min-height: 44px;
    box-sizing: content-box;
    padding-bottom: var(--orbit-bottom);
    translate: 0 var(--orbit-shift);
    font:
      14px/1.5 'IBM Plex Mono',
      Consolas,
      monospace;
    color: #d8e4f0;
  }
  @media (max-width: 900px) {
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
    .hero {
      padding-bottom: max(6px, var(--cookie-space, 0px));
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

</style>
