<template>
  <UContainer class="pt-9 pb-12">
    <UBreadcrumb :items="breadcrumbs" class="mb-4" />

    <h1 id="games-title" class="page-title mb-6">
      Игры
    </h1>

    <ul aria-labelledby="games-title" class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
      <li v-for="game in games" :key="game.path" class="min-w-0">
        <a
          :href="game.path"
          target="_blank"
          rel="noopener"
          class="group flex h-full flex-col overflow-hidden rounded-xl border border-default bg-white transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <img
            :src="game.cover.src"
            :width="game.cover.width"
            :height="game.cover.height"
            alt=""
            class="aspect-[1.95] w-full object-cover"
          />
          <div class="flex flex-1 flex-col gap-2 p-5 md:min-h-[178px]">
            <h2 class="text-xl font-semibold tracking-tight text-highlighted">{{ game.name }}</h2>
            <p class="text-sm leading-relaxed text-toned">{{ game.description }}</p>
            <span class="mt-auto inline-flex items-center gap-2 pt-6 text-[15px] font-semibold text-primary">
              Играть в новой вкладке
              <UIcon name="i-lucide-external-link" class="size-4" aria-hidden="true" />
            </span>
          </div>
        </a>
      </li>
    </ul>
  </UContainer>
</template>

<script setup lang="ts">
const breadcrumbs = [{ label: 'Главная', to: '/' }, { label: 'Игры' }]
const games = [
  {
    name: 'Мех на мех',
    path: '/games/meh-na-meh/index.html',
    cover: { src: '/games/meh-na-meh/assets/zastavka.webp', width: 1846, height: 852 },
    description: 'Сямжинский файтинг на двоих. Девять бойцов, четыре арены, клавиатура и геймпады Xbox.',
  },
  {
    name: 'Бронегниль',
    path: '/games/bronegnil/index.html',
    cover: { src: '/games/bronegnil/cover.png', width: 1250, height: 606 },
    description: 'Танчики на двоих. Защищайте реактор от семи волн врагов и боссов. Клавиатура и геймпады Xbox.',
  },
]
const { siteUrl } = useRuntimeConfig().public
const url = `${siteUrl}/games`
const title = 'Игры — and-shu.ru'
const description = 'Каталог браузерных игр Андрея Шушунова.'

useSeoMeta({ title, description, ogTitle: title, ogDescription: description, ogUrl: url })
useHead({ link: [{ rel: 'canonical', href: url }] })
</script>
