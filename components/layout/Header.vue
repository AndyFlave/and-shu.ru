<template>
  <header class="site-header" :class="{ home }">
    <div class="header-inner">
      <NuxtLink class="brand" to="/">and-shu.ru</NuxtLink>
      <nav aria-label="Навигация">
        <div class="sections">
          <NuxtLink
            to="/tools"
            :class="{ 'section-active': route.path.startsWith('/tools/') }"
          >
            Инструменты
          </NuxtLink>
          <NuxtLink to="/games">Игры</NuxtLink>
        </div>
        <a
          class="github"
          href="https://github.com/AndyFlave"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="github-label">GitHub</span>
          <UIcon name="i-lucide-github" class="github-icon size-4" aria-hidden="true" />
          <UIcon
            name="i-lucide-arrow-up-right"
            class="size-4"
            aria-hidden="true"
          />
        </a>
        <button
          v-if="canInstall"
          class="install"
          type="button"
          aria-label="Установить приложение"
          @click="install"
        >
          <UIcon name="i-lucide-download" class="size-5" aria-hidden="true" />
        </button>
      </nav>
    </div>
  </header>
</template>

<script setup lang="ts">
  defineProps<{ home?: boolean }>()
  const route = useRoute()
  const { canInstall, install } = useInstallPrompt()
</script>

<style scoped>
  .site-header {
    color: white;
  }
  .site-header:not(.home) {
    background: #07101b url('/orbit/giant.webp') center top / max(100%, 1440px) auto no-repeat;
  }
  .github-icon {
    display: none;
  }
  .sections a:is(.router-link-active, .section-active) {
    color: white;
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: #d5deea;
    text-underline-offset: 7px;
    text-decoration-thickness: 2px;
  }
  .header-inner,
  nav,
  .sections,
  nav a,
  nav button {
    display: flex;
    align-items: center;
  }
  .header-inner {
    height: var(--ui-header-height);
    gap: 16px;
    justify-content: space-between;
    padding-inline: var(--page-gutter);
  }
  .home .header-inner {
    padding-inline: 0;
  }
  .brand {
    position: relative;
    top: -1px;
    white-space: nowrap;
    font-size: 23px;
    font-weight: 700;
    letter-spacing: -0.5px;
  }
  nav {
    gap: 16px;
    color: #d5deea;
    font-size: 15px;
    font-weight: 500;
  }
  .sections {
    gap: 32px;
  }
  .sections a {
    position: relative;
    top: -1px;
  }
  .github-label {
    position: relative;
    top: 1px;
  }
  nav a,
  nav button {
    min-height: 44px;
    gap: 2px;
  }
  nav button {
    cursor: pointer;
  }
  nav a:hover,
  nav a.router-link-active,
  nav button:hover {
    color: #bcdcff;
  }
  @media (min-width: 720px) {
    .header-inner {
      position: relative;
    }
    .sections {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
    }
    .github:has(+ .install)::after {
      content: '';
      width: 1px;
      height: 18px;
      margin-left: 10px;
      background: #d5deea80;
    }
  }
  @media (max-width: 900px) {
    nav {
      font-size: 14px;
    }
    .sections a {
      top: -2px;
    }
    .github-label {
      top: -1px;
    }
  }
  @media (max-width: 520px) {
    .sections a {
      top: -1px;
    }
    .github-label {
      top: 1px;
    }
    .site-header:not(.home) {
      background-position: 59% top;
    }
    .header-inner {
      height: 62px;
    }
    .sections {
      gap: 8px;
    }
    nav {
      gap: 8px;
      flex: 1;
      font-size: 13px;
    }
    .github {
      margin-left: auto;
    }
    .brand {
      font-size: 18px;
    }
    .header-inner:has(.install) .brand {
      font-size: 16px;
    }
  }
  @media (max-width: 365px) {
    .header-inner {
      gap: 8px;
    }
    .sections {
      gap: 5px;
    }
    .brand {
      font-size: 16px;
      top: 0;
    }
    nav {
      font-size: 12px;
      gap: 5px;
    }
  }
  @media (max-width: 430px) {
    .github-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .github .iconify {
      display: none;
    }
    .github .github-icon {
      display: block;
      position: relative;
      top: 1px;
    }
    .github {
      justify-content: center;
      min-width: 32px;
      margin-right: 8px;
    }
    .header-inner:has(.install) {
      gap: 6px;
    }
    .header-inner:has(.install) nav {
      gap: 4px;
    }
    .header-inner:has(.install) .github {
      min-width: 20px;
      margin-right: 0;
    }
  }
  @media (max-width: 385px) {
    .github {
      min-width: 20px;
      margin-right: 0;
    }
  }
  @media (max-width: 345px) {
    .header-inner {
      gap: 5px;
    }
    .brand {
      font-size: 15px;
    }
    nav {
      gap: 4px;
    }
  }
  @media (max-height: 360px) and (orientation: landscape) {
    .header-inner {
      height: 44px;
    }
  }
</style>
