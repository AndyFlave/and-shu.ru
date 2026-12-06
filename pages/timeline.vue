<template>
  <UContainer>
    <NuxtLink to="/tools/life-in-weeks">Открыть карту жизни в неделях</NuxtLink>
  </UContainer>
</template>

<script setup lang="ts">
definePageMeta({
  middleware(to) {
    return navigateTo(
      { path: '/tools/life-in-weeks', query: to.query, hash: to.hash },
      { redirectCode: 301, replace: true }
    )
  },
})
</script>
