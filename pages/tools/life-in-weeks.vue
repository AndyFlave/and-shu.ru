<template>
  <div class="flex flex-col">
    <UContainer class="flex flex-1 flex-col pt-7 pb-12">
      <UBreadcrumb :items="breadcrumbs" class="mb-6" />
      <div
        class="grid flex-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_calc(438px+var(--sound-clearance))] lg:gap-16 xl:gap-20"
      >
        <!-- ЛЕВАЯ КОЛОНКА: контент + статистика -->
        <aside class="flex min-h-0 flex-col gap-6">
          <header class="space-y-3">
            <h1
              class="page-title"
            >
              Карта жизни в неделях
            </h1>
            <p class="max-w-[48ch] text-sm leading-relaxed text-toned sm:text-base">
              Каждая клетка — одна неделя жизни. В ряду 52 недели.
              Укажите дату рождения и ожидаемую продолжительность жизни, чтобы построить свою карту.
            </p>
          </header>

          <div class="flex flex-wrap items-center gap-2">
            <UButton
              :label="isCustomized ? 'Изменить данные' : 'Построить свою карту времени'"
              color="primary"
              size="lg"
              class="min-h-12 flex-1 justify-center sm:flex-none sm:px-5"
              @click="settingsOpen = true"
            />
            <UButton
              v-if="isCustomized"
              icon="i-lucide-rotate-ccw"
              color="neutral"
              variant="ghost"
              size="lg"
              square
              aria-label="Сбросить к дефолтным данным"
              @click="reset"
            />
          </div>

          <!-- СТАТИСТИКА -->
          <section class="space-y-5 border-t border-default/60 pt-5">
            <!-- Эмоциональный заголовок с акцентом на «осталось» -->
            <div class="space-y-1">
              <p class="text-sm text-muted">
                Впереди
              </p>
              <p class="text-[26px] font-semibold text-success">
                {{ metrics.remainingWeeks.toLocaleString('ru-RU') }}
                <span class="ml-1 text-base font-medium text-toned">недель</span>
              </p>
              <p class="text-sm text-muted">
                {{ remainingMottoText }}
              </p>
            </div>

            <!-- Большие проценты: акцент на «Прожито / Осталось» -->
            <div class="space-y-2">
              <div class="flex items-end justify-between gap-3">
                <div>
                  <p class="text-sm text-muted">
                    Прожито
                  </p>
                  <p class="text-xl font-semibold text-primary sm:text-3xl">
                    {{ metrics.livedPercent.toFixed(1) }}<span class="text-base font-medium">%</span>
                  </p>
                </div>
                <div class="text-right">
                  <p class="text-sm text-muted">
                    Осталось
                  </p>
                  <p class="text-xl font-semibold text-success sm:text-3xl">
                    {{ metrics.remainingPercent.toFixed(1) }}<span class="text-base font-medium">%</span>
                  </p>
                </div>
              </div>

              <div
                class="h-2 w-full overflow-hidden rounded-full bg-accented"
                role="progressbar"
                :aria-valuenow="metrics.livedPercent"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="`Прожито ${metrics.livedPercent.toFixed(1)}%`"
              >
                <div
                  class="h-full rounded-full bg-brand-500 transition-[width] duration-500"
                  :style="{ width: `${metrics.livedPercent}%` }"
                />
              </div>

              <p class="text-right text-xs text-muted">
                Возраст
                <span class="font-mono text-toned">{{ metrics.age }}</span>
                /
                <span class="font-mono text-toned">{{ lifespanYears }}</span>
              </p>
            </div>

            <!-- Компактная таблица: прожито / осталось -->
            <table class="w-full text-right text-xs sm:text-sm" aria-label="Прожитое и оставшееся время">
              <thead class="text-muted">
                <tr>
                  <th scope="col" class="pb-2 text-left font-medium">Период</th>
                  <th scope="col" class="pb-2 font-medium">Прожито</th>
                  <th scope="col" class="pb-2 font-medium">Осталось</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-default/60 border-t border-default">
                <tr v-for="row in detailRows" :key="row.label">
                  <th scope="row" class="py-2 text-left font-medium text-toned">{{ row.label }}</th>
                  <td class="font-mono text-primary">{{ row.lived }}</td>
                  <td class="font-mono text-success">{{ row.remaining }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </aside>

        <!-- ПРАВАЯ КОЛОНКА: виджет на всю высоту -->
        <div class="flex min-h-0 w-full">
          <TimelineLifeWeeksGrid :rows="rows" :weeks-per-year="weeksPerYear" />
        </div>
      </div>
    </UContainer>

    <TimelineSettingsDialog v-model:open="settingsOpen" />
  </div>
</template>

<script setup lang="ts">
const seoTitle = 'Жизнь в неделях — карта прожитых недель и memento mori'
const seoDescription =
  'Карта жизни в неделях: введите дату рождения и увидите все прожитые и оставшиеся недели. Визуализация memento mori — простой способ почувствовать ценность времени.'
const ogDescription =
  'Каждая клетка — одна неделя жизни. Прожитые закрашены, текущая выделена. Memento mori как карта времени.'
const { siteUrl } = useRuntimeConfig().public
const pageUrl = `${siteUrl}/tools/life-in-weeks`
const breadcrumbs = [
  { label: 'Главная', to: '/' },
  { label: 'Инструменты', to: '/tools' },
  { label: 'Жизнь в неделях' },
]

useHead({
  title: seoTitle,
  meta: [
    { name: 'description', content: seoDescription },
    {
      name: 'keywords',
      content:
        'жизнь в неделях, memento mori, мементо мори, карта жизни в неделях, прожитые недели, визуализация жизни, годы жизни в неделях, сколько недель в жизни',
    },
    { property: 'og:title', content: 'Жизнь в неделях — memento mori' },
    { property: 'og:description', content: ogDescription },
    { property: 'og:type', content: 'website' },
    { property: 'og:url', content: pageUrl },
    { property: 'og:locale', content: 'ru_RU' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: 'Жизнь в неделях — memento mori' },
    { name: 'twitter:description', content: ogDescription },
  ],
  link: [{ rel: 'canonical', href: pageUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Жизнь в неделях',
        alternateName: 'Memento mori — карта времени',
        description: seoDescription,
        url: pageUrl,
        inLanguage: 'ru',
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
      }),
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.label,
          item: item.to ? `${siteUrl}${item.to}` : pageUrl,
        })),
      }),
    },
  ],
})

const { lifespanYears, birthDate, isCustomized, load, reset } =
  useLifeWeeksSettings()

const { rows, metrics, weeksPerYear } = useLifeWeeks({
  birthDate,
  lifespanYears,
})

const settingsOpen = ref(false)

onMounted(() => {
  load()
})

const fmt = (n: number) => n.toLocaleString('ru-RU')

const detailRows = computed(() => [
  { label: 'Месяцы',  lived: fmt(metrics.value.livedMonths),  remaining: fmt(metrics.value.remainingMonths) },
  { label: 'Недели',  lived: fmt(metrics.value.livedWeeks),   remaining: fmt(metrics.value.remainingWeeks) },
  { label: 'Дни',     lived: fmt(metrics.value.livedDays),    remaining: fmt(metrics.value.remainingDays) },
  { label: 'Часы',    lived: fmt(metrics.value.livedHours),   remaining: fmt(metrics.value.remainingHours) },
  { label: 'Минуты',  lived: fmt(metrics.value.livedMinutes), remaining: fmt(metrics.value.remainingMinutes) },
])

/** Эмоциональный лозунг — переключается по числу оставшихся недель. */
const remainingMottoText = computed<string>(() => {
  const w = metrics.value.remainingWeeks
  const d = metrics.value.remainingDays
  if (w <= 0) {
    return 'Цените каждый день — впереди важное.'
  }
  if (w < 100) {
    return 'Каждая неделя — отдельная история.'
  }
  if (w < 1000) {
    return `${fmt(w)} суббот и ${fmt(d)} закатов впереди.`
  }
  return `${fmt(d)} закатов впереди — столько же возможностей.`
})
</script>
