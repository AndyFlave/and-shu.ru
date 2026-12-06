<template>
  <UContainer class="pt-5 pb-8 sm:pt-7 sm:pb-12">
    <UBreadcrumb :items="breadcrumbs" class="mb-3" />

    <h1
      id="tools-title"
      class="mb-4 text-2xl font-semibold tracking-tight text-highlighted sm:mb-6 sm:text-4xl"
    >
      {{ catalogName }}
    </h1>

    <ul
      aria-labelledby="tools-title"
      class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3"
    >
      <li v-for="tool in tools" :key="tool.slug" class="min-w-0">
        <NuxtLink
          :to="tool.path"
          :aria-labelledby="`${tool.slug}-title`"
          :aria-describedby="`${tool.slug}-description`"
          class="group flex h-full flex-col gap-3 rounded-xl border border-default bg-elevated/55 p-4 transition-colors hover:border-primary/40 hover:bg-elevated/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5"
        >
          <div class="flex items-center gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <UIcon :name="tool.icon" class="size-5" aria-hidden="true" />
            </span>
            <span class="grow text-xs font-medium text-toned">
              {{ toolCategories[tool.category] }}
            </span>
            <UIcon
              name="i-lucide-arrow-right"
              class="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary motion-reduce:transform-none"
              aria-hidden="true"
            />
          </div>

          <div class="space-y-1">
            <h2 :id="`${tool.slug}-title`" class="text-lg font-semibold tracking-tight text-highlighted">
              {{ tool.name }}
            </h2>
            <p :id="`${tool.slug}-description`" class="text-sm leading-relaxed text-toned">
              {{ tool.description }}
            </p>
          </div>
        </NuxtLink>
      </li>
    </ul>
  </UContainer>
</template>

<script setup lang="ts">
import { toolCategories, tools } from '~/data/tools'

definePageMeta({
  mainPadding: false,
})

const breadcrumbs = [{ label: 'Главная', to: '/' }, { label: 'Инструменты' }]
const catalogName = 'Онлайн-инструменты'
const { siteUrl } = useRuntimeConfig().public
const pageUrl = `${siteUrl}/tools`
const title = `${catalogName} и мини-приложения — and-shu.ru`
const description =
  'Каталог онлайн-инструментов Андрея Шушунова. Карта «Жизнь в неделях» показывает прожитые и оставшиеся недели по дате рождения.'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: pageUrl,
  ogType: 'website',
  twitterCard: 'summary',
  twitterTitle: title,
  twitterDescription: description,
})

useHead({
  link: [{ rel: 'canonical', href: pageUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: catalogName,
            description,
            url: pageUrl,
            inLanguage: 'ru',
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: tools.length,
              itemListElement: tools.map((tool, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: tool.name,
                url: `${siteUrl}${tool.path}`,
              })),
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: breadcrumbs.map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.label,
              item: item.to ? `${siteUrl}${item.to}` : pageUrl,
            })),
          },
        ],
      }),
    },
  ],
})
</script>
