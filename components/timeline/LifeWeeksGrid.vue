<template>
  <div class="flex h-full w-full flex-col gap-3">
    <ul
      class="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:gap-x-6 sm:text-sm lg:justify-start lg:pl-6"
      aria-label="Легенда"
    >
      <li
        class="inline-flex items-center gap-2"
      >
        <span class="size-2.5 rounded-[2px] bg-brand-500" aria-hidden="true" />
        <span class="text-toned">Прожитая</span>
      </li>
      <li
        class="inline-flex items-center gap-2"
      >
        <span class="size-2.5 rounded-[2px] bg-success" aria-hidden="true" />
        <span class="text-toned">Текущая</span>
      </li>
      <li
        class="inline-flex items-center gap-2"
      >
        <span class="size-2.5 rounded-[2px] bg-accented ring-1 ring-default" aria-hidden="true" />
        <span class="text-toned">Будущая</span>
      </li>
    </ul>

    <!-- Грид: ширина зафиксирована по breakpoint'у, ячейки квадратные.
         На мобиле центрируем, на lg+ прижимаем к правому краю колонки. -->
    <div class="grid-wrapper flex flex-1 items-start justify-center lg:justify-end">
      <div
        class="life-grid grid"
        :style="{
          gridTemplateColumns: `var(--label-col) repeat(${weeksPerYear}, var(--cell))`,
          gridTemplateRows: `var(--label-col) repeat(${rows.length}, var(--cell))`,
        }"
        role="grid"
        :aria-rowcount="rows.length + 1"
        :aria-colcount="weeksPerYear + 1"
      >
        <!-- Заголовок-подпись колонки слева -->
        <div
          class="flex items-end justify-end pr-1.5 font-mono text-[10px] leading-none text-muted"
          aria-hidden="true"
        >
          Лет
        </div>
        <!-- Заголовочный ряд: пустые слоты для выравнивания -->
        <div
          v-for="n in weeksPerYear"
          :key="`head-${n}`"
          aria-hidden="true"
        />

        <template v-for="row in rows" :key="row.rowIndex">
          <!-- Возраст слева, видимый каждые 4 года + последняя строка -->
          <div
            class="flex items-center justify-end pr-1.5 font-mono text-[10px] leading-none text-muted"
            :class="{ 'opacity-0': !showAgeLabel(row.rowIndex) }"
            aria-hidden="true"
          >
            {{ ageLabel(row.rowIndex) }}
          </div>

          <!-- 52 недели -->
          <span
            v-for="week in row.weeks"
            :key="week.index"
            :title="`${formatDate(week.start)} — ${formatDate(week.end)}`"
            :class="cellClass(week.status)"
            class="transition-colors"
            role="gridcell"
            :aria-label="`Неделя ${week.index + 1}: ${statusLabel(week.status)}`"
          />
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LifeRow, WeekStatus } from '~/composables/useLifeWeeks'

interface Props {
  rows: LifeRow[]
  weeksPerYear: number
}

const props = defineProps<Props>()
const rowsLen = computed(() => props.rows.length)

/**
 * Метка возраста в строке = age в начале этой строки (0-based, как в legacy).
 * Текущая неделя 32-летнего попадает в строку с меткой «32».
 * Поскольку rows.length = lifespan + 1 (последний ряд = «хвост» сверх lifespan),
 * метка для rowIndex просто = rowIndex (0..80).
 */
const ageLabel = (rowIndex: number): number => rowIndex

const showAgeLabel = (rowIndex: number): boolean => {
  if (rowIndex === 0) {
    return false
  }
  if (rowIndex === rowsLen.value - 1) {
    return true
  }
  return rowIndex % 4 === 0
}

const cellClass = (status: WeekStatus): string => {
  if (status === 'past') {
    return 'bg-brand-500 hover:brightness-110'
  }
  if (status === 'current') {
    return 'bg-success ring-1 ring-inset ring-success/80'
  }
  return 'bg-accented hover:bg-neutral-100'
}

const STATUS_LABELS: Record<WeekStatus, string> = {
  past: 'прожита',
  current: 'текущая',
  future: 'впереди',
}

const statusLabel = (status: WeekStatus): string => STATUS_LABELS[status]

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const formatDate = (d: Date): string => dateFormatter.format(d)
</script>

<style scoped>
.grid-wrapper {
  container-type: inline-size;
  margin-right: var(--sound-clearance);
  padding-block-end: 6px;
}

.life-grid {
  --cell: min(4px, calc((100cqw - var(--label-col)) / 52 - 1px));
  --label-col: 20px;
  gap: 1px;
}

@media (min-width: 640px) {
  .life-grid {
    --cell: 6px;
    --label-col: 22px;
    gap: 2px;
  }
}
</style>
