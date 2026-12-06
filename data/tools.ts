export const toolCategories = {
  visualization: 'Визуализация',
} as const

export const tools = [
  {
    slug: 'life-in-weeks',
    name: 'Жизнь в неделях',
    path: '/tools/life-in-weeks',
    category: 'visualization',
    icon: 'i-lucide-grid-2x2',
    description:
      'Карта прожитых и оставшихся недель по дате рождения.',
  },
] as const
