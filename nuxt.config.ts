// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: true },
  modules: ['@nuxt/ui'],
  ui: { fonts: false, colorMode: false },

  $development: {
    experimental: {
      // Файловый кэш payload в dev конфликтует для /tools и вложенных маршрутов.
      payloadExtraction: false,
    },
  },

  nitro: {
    preset: 'static',
    prerender: {
      crawlLinks: false,
      routes: ['/', '/tools', '/tools/life-in-weeks', '/tools/domain-routes', '/games', '/timeline', '/privacy'],
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'Андрей Шушунов — личный сайт, инструменты и игры',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width,initial-scale=1' },
        { name: 'format-detection', content: 'telephone=no' },
        { name: 'yandex-verification', content: '557f48d6fd4c99e2' },
        {
          name: 'description',
          content:
            'Личный сайт Андрея Шушунова. Карта жизни в неделях, инструмент проверки DNS и маршрутов для Keenetic, браузерные игры.',
        },
        { property: 'og:title', content: 'Андрей Шушунов — личный сайт' },
        {
          property: 'og:description',
          content:
            'Инструменты, визуализации и браузерные игры Андрея Шушунова.',
        },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: 'https://and-shu.ru/' },
        { property: 'og:locale', content: 'ru_RU' },
        { name: 'theme-color', content: '#07101b' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'and-shu' },
      ],
      link: [
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/orbit/cyrillic.woff2', crossorigin: 'anonymous' },
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/orbit/latin.woff2', crossorigin: 'anonymous' },
        { rel: 'stylesheet', href: '/orbit/fonts.css' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/svg+xml', href: '/icon.svg' },
        { rel: 'apple-touch-icon', href: '/icon.svg' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },

  runtimeConfig: {
    public: {
      yandexMetrikaId: '92329310',
      siteUrl: 'https://and-shu.ru',
      contactEmail: 'infinitumDevelopment@yandex.ru',
    },
  },

  icon: {
    serverBundle: {
      collections: ['lucide', 'simple-icons'],
    },
  },
  css: ['~/assets/css/main.css'],
  typescript: {
    strict: true,
    typeCheck: true,
  },

  vite: {
    optimizeDeps: {
      include: ['@vue/devtools-core', '@vue/devtools-kit'],
    },
  },
})
