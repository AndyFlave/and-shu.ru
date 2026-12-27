<template>
  <div>
    <FirstScreen />
    <ToolCatalog home />
  </div>
</template>

<script setup lang="ts">
import FirstScreen from './components/FirstScreen.vue'

useHead({
  link: [
    { rel: 'preload', as: 'font', type: 'font/woff2', href: '/orbit/unbounded-cyrillic.woff2', crossorigin: 'anonymous' },
    { rel: 'preload', as: 'font', type: 'font/woff2', href: '/orbit/unbounded-latin.woff2', crossorigin: 'anonymous' },
  ],
})
</script>
