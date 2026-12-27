<template>
  <header class="site-header" :class="{ home }">
    <div class="header-inner">
      <NuxtLink class="brand" to="/">and-shu.ru</NuxtLink>
      <nav aria-label="Навигация">
        <NuxtLink v-if="!home" to="/tools">Инструменты</NuxtLink>
        <NuxtLink to="/games">Игры</NuxtLink>
        <a
          href="https://github.com/shushunov-andrey"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub
          <UIcon
            name="i-lucide-arrow-up-right"
            class="size-4"
            aria-hidden="true"
          />
        </a>
        <button
          v-if="canInstall"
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
  const { canInstall, install } = useInstallPrompt()
</script>

<style scoped>
  .site-header {
    background: #07101b;
    color: white;
  }
  .header-inner,
  nav,
  nav a,
  nav button {
    display: flex;
    align-items: center;
  }
  .header-inner {
    height: var(--ui-header-height);
    justify-content: space-between;
    padding-inline: var(--page-gutter);
  }
  .brand {
    white-space: nowrap;
    font-size: 23px;
    font-weight: 700;
    letter-spacing: -0.5px;
  }
  nav {
    gap: clamp(22px, 3vw, 48px);
    font-size: 15px;
    font-weight: 500;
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
  .home {
    background: transparent;
  }
  .home .header-inner {
    height: clamp(64px, 12dvh, 112px);
    padding: 0;
  }
  @media (max-width: 900px) {
    .home .header-inner {
      height: clamp(58px, 10dvh, 84px);
    }
    nav {
      font-size: 14px;
      gap: 18px;
    }
  }
  @media (max-width: 520px) {
    .brand {
      font-size: 18px;
    }
    nav {
      gap: 12px;
      font-size: 13px;
    }
    .home .brand {
      font-size: 23px;
    }
    .home nav {
      gap: 20px;
      font-size: 14px;
    }
    .header-inner:has(button) nav {
      gap: 8px;
    }
    .header-inner:has(button) .brand {
      font-size: 16px;
    }
  }
  @media (max-width: 365px) {
    .site-header:not(.home) .header-inner:has(button) {
      padding-inline: 12px;
    }
    .header-inner:has(button) nav {
      gap: 6px;
    }
    .brand {
      font-size: 16px;
    }
    nav {
      gap: 8px;
      font-size: 12px;
    }
    .home .brand {
      font-size: 20px;
    }
    .home nav {
      gap: 14px;
      font-size: 13px;
    }
  }
  @media (max-height: 540px) and (orientation: landscape) {
    .home .header-inner {
      height: 50px;
    }
    .home nav {
      padding-right: 56px;
    }
  }
  @media (max-height: 360px) and (orientation: landscape) {
    .home .header-inner {
      height: 42px;
    }
  }
</style>
