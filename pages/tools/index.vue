<template>
  <ToolCatalog />
</template>

<script setup lang="ts">
import { catalogName, tools, toolsBreadcrumbs as breadcrumbs } from '~/data/tools'

const { siteUrl } = useRuntimeConfig().public
const pageUrl = `${siteUrl}/tools`
const title = `${catalogName} и мини-приложения — and-shu.ru`
const description =
  'Онлайн-инструменты Андрея Шушунова: карта «Жизнь в неделях», поиск IP-адресов домена и экспорт маршрутов для Keenetic.'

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
