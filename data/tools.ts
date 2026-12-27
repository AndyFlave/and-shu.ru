export const catalogName = 'Онлайн-инструменты'
export const toolsBreadcrumbs = [{ label: 'Главная', to: '/' }, { label: 'Инструменты' }]

export const toolCategories = {
  visualization: 'Визуализация',
  network: 'Сеть',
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
  {
    slug: 'domain-routes',
    name: 'IP-адреса и маршруты домена',
    path: '/tools/domain-routes/',
    category: 'network',
    icon: 'i-lucide-network',
    description: 'DNS-сводка по домену и .bat со статическими маршрутами для Keenetic.',
  },
] as const
