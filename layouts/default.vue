<template>
  <div
    class="relative flex min-h-dvh flex-col"
    :class="[isToolsPage ? 'bg-zinc-800' : 'bg-default', { 'overflow-hidden': overflowHidden }]"
  >
    <SpaceBackground v-if="!isToolsPage" fullscreen />
    <LayoutHeader />

    <UMain class="relative z-10" :class="{ 'py-8': mainPadding }">
      <slot />
    </UMain>

    <LayoutFooter :class="{ 'border-t border-default bg-default': isToolsPage }" />

    <ClientOnly>
      <CookieBanner />
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const isToolsPage = computed(() => route.path === '/tools' || route.path.startsWith('/tools/'))
const mainPadding = computed(() => route.meta.mainPadding !== false)
const overflowHidden = computed(() => route.meta.overflowHidden === true)

useHead(() => ({
  bodyAttrs: { class: isToolsPage.value ? 'tools-theme' : undefined },
}))
</script>
