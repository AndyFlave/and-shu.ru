<template>
  <UContainer
    id="tools"
    as="section"
    :class="home ? 'py-8 sm:pt-[3.6vw] sm:pb-[5vw]' : 'pt-9 pb-16'"
    aria-labelledby="tools-title"
  >
    <template v-if="home">
      <h2
        id="tools-title"
        class="mb-6 text-[26px] font-medium tracking-[-.03em] sm:text-[clamp(26px,3.33vw,48px)]"
      >
        Инструменты
      </h2>
    </template>
    <template v-else>
      <UBreadcrumb :items="toolsBreadcrumbs" class="mb-4" />
      <h1 id="tools-title" class="page-title mb-7">{{ catalogName }}</h1>
    </template>

    <ul class="divide-y divide-default border-y border-default">
      <li v-for="tool in tools" :key="tool.slug">
        <NuxtLink :to="tool.path" class="tool-link group">
          <strong>{{ tool.name }}</strong>
          <span class="text-sm text-muted md:text-base">
            {{
              home && tool.slug === 'domain-routes'
                ? 'Проверьте DNS-записи домена и скачайте маршруты для Keenetic.'
                : tool.description
            }}
          </span>
          <UIcon
            name="i-lucide-arrow-right"
            class="arrow size-6 text-primary"
            aria-hidden="true"
          />
        </NuxtLink>
      </li>
    </ul>
  </UContainer>
</template>

<script setup lang="ts">
  import { catalogName, tools, toolsBreadcrumbs } from '~/data/tools'

  defineProps<{ home?: boolean }>()
</script>

<style scoped>
  .tool-link {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 24px;
    gap: 8px 16px;
    padding: 20px 0;
    align-items: center;
  }
  strong {
    font-size: 20px;
    line-height: 1.4;
    letter-spacing: -0.025em;
  }
  .arrow {
    grid-area: 1 / 2;
    transition: transform 0.2s;
  }
  .tool-link:hover strong {
    color: var(--ui-primary);
  }
  .tool-link:hover .arrow {
    transform: translateX(3px);
  }
  @media (min-width: 768px) {
    .tool-link {
      grid-template-columns: 35% minmax(0, 1fr) 24px;
      gap: 32px;
      min-height: 96px;
    }
    strong {
      font-size: clamp(19px, 1.74vw, 25px);
    }
    .arrow {
      grid-area: auto;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .arrow {
      transition: none;
    }
    .tool-link:hover .arrow {
      transform: none;
    }
  }
</style>
