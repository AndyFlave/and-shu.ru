# and-shu.ru

Личный сайт. Nuxt 4, статический пререндер (`nitro.preset = 'static'`),
Tailwind v4, @nuxt/ui v4.

## Локальная разработка

```bash
yarn install
yarn dev          # http://localhost:3000
```

Прочие скрипты:

```bash
yarn generate     # статический билд в .output/public
yarn preview      # локальный предпросмотр сборки
yarn test         # тесты DNS и экспорта маршрутов (Node.js 22.18+)
yarn typecheck    # vue-tsc
```

## Архитектура

- **`pages/`** — `/` (главная), `/tools` (каталог инструментов),
  `/tools/life-in-weeks` (жизнь в неделях), `/tools/domain-routes/` (DNS-сводка
  и экспорт маршрутов для Keenetic), `/games` (каталог игр), `/privacy`.
- **`data/tools.ts`** — список инструментов с категориями для карточек каталога.
- **`components/`** — `CookieBanner.vue`, `SpaceBackground.vue`, секции главной
  (`pages/index/components/`), `layout/Header.vue`, `layout/Footer.vue`.
- **`composables/`** — `useCookieConsent` (управление согласием),
  `useInstallPrompt` (PWA-установка), `useLifeWeeks` / `useLifeWeeksSettings`
  (виджет «жизнь в неделях»), `useMediaQuery` (реактивный matchMedia).
- **`plugins/yandex-metrika.client.ts`** — Метрика, грузится лениво только
  после согласия cookie, SPA-трекинг через `router.afterEach`.
- **`public/.htaccess`** — SPA fallback и кэширование.

Старый адрес `/timeline` перенаправляется на `/tools/life-in-weeks` с кодом 301.
На Apache правило выполняется до проверки существующих файлов; в Nuxt
редирект обеспечивает middleware старой страницы. Query-параметры сохраняются.
В статической сборке также создаётся HTML с переходом для других хостингов.

Серверных рантайм-зависимостей нет: всё работает как статический сайт.
Инструмент маршрутов запрашивает Google Public DNS из браузера и формирует
`.bat` локально из найденных публичных IPv4-адресов.

## Игры

«Мех на мех» открывается из каталога в отдельной вкладке и работает как
статическая игра. Исходники и игровые ресурсы лежат в `public/games/meh-na-meh/`.
В файлах `fighters/` рост `heightCm` задаёт высоту спрайтов, вес `weightKg` влияет на
ширину силуэта с учётом роста. Параметры `width` и `height` отвечают за боевые
коллизии. Вес Никитоса, Лёхи и Сани, а также рост Никитоса и Сани заданы
приблизительно для игры.

[План развития и добавление бойцов](docs/meh-na-meh-roadmap.md).

«Бронегниль» — локальный кооператив на двоих. Исходники и голоса боссов
лежат в `public/games/bronegnil/`. История боёв хранится в IndexedDB браузера.

## Аналитика и cookie

- Метрика инициализируется только после нажатия «Принять» в баннере.
- Согласие хранится в `localStorage` под ключом `and-shu:cookie-consent:v1`
  (`accepted` / `declined`).
- Для повторного теста баннера:
  `localStorage.removeItem('and-shu:cookie-consent:v1')` → перезагрузка.

## Деплой

Push в `main` → GitHub Actions собирает статический билд и публикует его
на хостинге. Конфиг — `.github/workflows/deploy.yml`. Параметры
подключения и приватные ключи живут в Settings → Secrets and variables.
