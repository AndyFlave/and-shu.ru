<template>
  <footer class="border-t border-default">
    <UContainer class="flex flex-col gap-2 py-6 text-sm text-muted sm:flex-row sm:justify-between">
      <p>© {{ new Date().getFullYear() }} and-shu.ru</p>
      <NuxtLink to="/privacy" class="text-primary hover:underline">
        Политика конфиденциальности
      </NuxtLink>
    </UContainer>
  </footer>
</template>
