<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="opacity-0 translate-y-4"
    enter-to-class="opacity-100 translate-y-0"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="opacity-100 translate-y-0"
    leave-to-class="opacity-0 translate-y-4"
  >
    <div
      v-if="visible"
      ref="banner"
      role="dialog"
      aria-live="polite"
      aria-label="Уведомление об использовании cookie"
      class="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl sm:inset-x-4 sm:bottom-4"
    >
      <div
        class="rounded-xl border border-default bg-white p-4 shadow-lg sm:p-5"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
          <p class="text-sm leading-[22px] text-toned">
            Сайт использует cookie и сервис веб-аналитики Яндекс.Метрика для улучшения работы сайта.
            Подробнее — в
            <NuxtLink to="/privacy" class="text-primary underline-offset-2 hover:underline">
              политике конфиденциальности
            </NuxtLink>.
          </p>

          <div class="flex shrink-0 items-center justify-between gap-2">
            <UButton
              label="Отклонить"
              color="neutral"
              variant="ghost"
              size="lg"
              @click="onDecline"
            />
            <UButton
              label="Принять"
              color="primary"
              size="lg"
              @click="onAccept"
            />
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
// load() вызывается из plugins/yandex-metrika.client.ts (единый источник истины).
const { consent, hydrated, accept, decline } = useCookieConsent()

const banner = ref<HTMLElement>()
watch(banner, (element, _, onCleanup) => {
  if (!element) {
    return
  }
  const root = document.documentElement
  const observer = new ResizeObserver(() => {
    // Учитываем высоту баннера и отступы сверху и снизу.
    root.style.setProperty('--cookie-space', `${element.offsetHeight + 24}px`)
  })
  observer.observe(element)
  onCleanup(() => {
    observer.disconnect()
    root.style.removeProperty('--cookie-space')
  })
})

const visible = computed(() => hydrated.value && consent.value === null)

const onAccept = () => accept()
const onDecline = () => decline()
</script>
