<template>
  <div class="flex min-h-dvh flex-col pb-[var(--cookie-space,0px)]">
    <LayoutHeader v-if="route.path !== '/'" />
    <UMain class="flex-1">
      <slot />
    </UMain>
    <LayoutFooter />
    <ClientOnly>
      <CookieBanner />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
</script>
