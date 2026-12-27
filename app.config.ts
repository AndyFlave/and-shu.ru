export default defineAppConfig({
  ui: {
    colors: {
      primary: 'brand',
      neutral: 'slate',
    },
    main: { base: 'min-h-0' },
    container: { base: 'mx-auto w-full px-[var(--page-gutter)] sm:px-[var(--page-gutter)] lg:px-[var(--page-gutter)]' },
    card: { slots: { root: 'rounded-xl bg-white', body: 'p-4 sm:p-6' } },
    button: { slots: { base: 'rounded-lg' } },
  },
  privacy: {
    // effectiveDate — дата вступления политики в силу, не меняется без причины.
    // lastUpdated — обновляем при правках текста политики.
    effectiveDate: '9 мая 2026 года',
    lastUpdated: '6 декабря 2026 года',
  },
})
