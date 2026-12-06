<template>
  <UContainer class="pt-5 pb-10 sm:pt-7 sm:pb-14">
    <UBreadcrumb :items="breadcrumbs" :ui="{ item: 'shrink-0 last:min-w-0 last:shrink' }" class="mb-4" />

    <header class="mb-6 max-w-2xl space-y-2 sm:mb-8">
      <h1 class="text-3xl font-semibold tracking-tight text-highlighted sm:text-4xl">
        {{ pageTitle }}
      </h1>
      <p class="text-sm leading-relaxed text-toned sm:text-base">
        Проверьте DNS-записи сайта и скачайте файл маршрутов к его IPv4-адресам для Keenetic.
      </p>
    </header>

    <UCard class="ym-hide-content">
      <form class="space-y-4" @submit.prevent="runLookup">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end">
          <UFormField label="Домен или URL" :error="domainError || undefined" class="min-w-0 flex-1">
            <UInput
              v-model="domain"
              icon="i-lucide-globe"
              placeholder="instagram.com"
              size="lg"
              class="w-full"
              autocomplete="off"
              autocapitalize="none"
              inputmode="url"
              :maxlength="2048"
              :spellcheck="false"
              :disabled="loading"
              :ui="{ base: 'ym-disable-keys' }"
            />
          </UFormField>
          <UButton
            type="submit"
            icon="i-lucide-search"
            label="Проверить DNS"
            size="lg"
            class="justify-center sm:mt-6 sm:self-start"
            :loading="loading"
          />
        </div>

        <UCheckbox
          v-if="showInstagramOption"
          v-model="includeInstagram"
          label="Добавить известные хосты Instagram"
          description="Веб-версия, API, CDN и короткие ссылки."
          :disabled="loading"
        />

        <details :open="extraError ? true : undefined">
          <summary class="w-fit cursor-pointer text-sm font-medium text-toned hover:text-highlighted">
            Дополнительные домены
          </summary>
          <UFormField
            label="Домены API, CDN или других узлов"
            :hint="`До ${maxLookupHosts} имён за запрос`"
            :error="extraError || undefined"
            class="mt-3"
          >
            <UTextarea
              v-model="extraDomains"
              placeholder="api.example.com&#10;cdn.example.com"
              :rows="3"
              class="w-full"
              :maxlength="4096"
              :spellcheck="false"
              :disabled="loading"
              :ui="{ base: 'ym-disable-keys' }"
            />
          </UFormField>
        </details>

        <p class="text-xs leading-relaxed text-muted">
          Для имени вида example.com проверяется также www.example.com. Запросы отправляются в Google Public DNS.
        </p>
      </form>
    </UCard>

    <p v-if="loading" role="status" class="mt-5 text-sm text-muted">
      Запрашиваем DNS-записи…
    </p>

    <section v-if="summary" aria-labelledby="dns-results-title" class="ym-hide-content mt-8 space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-2">
        <div class="min-w-0">
          <h2 id="dns-results-title" class="break-all text-xl font-semibold text-highlighted">
            {{ summary.host }}
          </h2>
          <p role="status" class="mt-1 text-sm text-muted">
            IPv4: {{ ipv4Addresses.length }} · IPv6: {{ ipv6Count }} · {{ summary.checkedAt }}
          </p>
        </div>
        <a v-if="routeLines.length" href="#keenetic-export" class="text-sm text-primary hover:underline lg:hidden">
          К скачиванию .bat
        </a>
      </div>

      <UAlert
        v-if="hasLookupErrors"
        color="warning"
        variant="subtle"
        icon="i-lucide-circle-alert"
        title="Ошибки при проверке DNS"
        description="Доступные ответы показаны ниже. Повторите проверку, чтобы получить пропущенные записи."
      />

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <UCard>
          <h3 class="mb-3 text-base font-semibold text-highlighted">DNS-записи</h3>

          <div class="divide-y divide-default">
            <details
              v-for="(result, index) in summary.results"
              :key="result.host"
              :open="index === 0"
              class="py-3 first:pt-0 last:pb-0"
            >
              <summary class="cursor-pointer break-all text-sm font-medium text-toned hover:text-highlighted">
                {{ result.host }} <span class="font-normal text-muted">({{ result.records.length }})</span>
              </summary>

              <p v-if="result.failedTypes.length" class="mt-2 text-sm text-warning">
                Запросы {{ result.failedTypes.join(', ') }} не удались.
              </p>
              <p v-if="result.notFound" class="mt-2 text-sm text-muted">
                {{ result.records.some((record) => record.type === 'CNAME')
                  ? 'Конечное имя цепочки CNAME отсутствует в DNS (NXDOMAIN).'
                  : 'Имя отсутствует в DNS (NXDOMAIN).' }}
              </p>
              <p v-else-if="!result.records.length && !result.failedTypes.length" class="mt-2 text-sm text-muted">
                Запрошенных записей нет.
              </p>

              <table v-if="result.records.length" class="mt-3 w-full table-fixed text-left text-xs sm:text-sm">
                <thead class="text-muted">
                  <tr>
                    <th scope="col" class="w-16 pb-2 font-medium">Тип</th>
                    <th scope="col" class="pb-2 font-medium">Значение</th>
                    <th scope="col" class="w-14 pb-2 text-right font-medium">TTL, с</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-default">
                  <tr v-for="record in result.records" :key="`${record.type}:${record.name}:${record.value}`">
                    <td class="py-2 align-top"><UBadge :label="record.type" color="neutral" variant="subtle" size="xs" /></td>
                    <td class="break-all py-2 pr-2 align-top">
                      <code class="text-highlighted">{{ record.value }}</code>
                      <p v-if="record.name !== result.host" class="mt-0.5 text-xs text-muted">{{ record.name }}</p>
                    </td>
                    <td class="py-2 text-right align-top tabular-nums text-muted">{{ record.ttl }}</td>
                  </tr>
                </tbody>
              </table>
            </details>
          </div>
        </UCard>

        <UCard id="keenetic-export" class="scroll-mt-24">
          <div class="space-y-4">
            <h3 class="text-base font-semibold text-highlighted">Маршруты Keenetic</h3>
            <p class="text-sm leading-relaxed text-toned">
              В файле по одному маршруту /32 на каждый найденный публичный IPv4. Адреса IPv6 доступны в DNS-сводке.
            </p>

            <UFormField label="IPv4-шлюз" :error="gatewayError || undefined">
              <UInput
                v-model.trim="gateway"
                placeholder="0.0.0.0"
                class="w-full"
                autocomplete="off"
                inputmode="url"
                :maxlength="15"
                :ui="{ base: 'ym-disable-keys' }"
              />
            </UFormField>
            <p class="text-xs leading-relaxed text-muted">
              Оставьте 0.0.0.0 для маршрута через выбранное подключение в Keenetic. Если нужен конкретный шлюз, укажите его IPv4.
            </p>

            <UButton
              icon="i-lucide-download"
              :label="routeLines.length ? `Скачать .bat (${routeLines.length})` : 'Скачать .bat'"
              :disabled="!routeLines.length"
              @click="downloadRoutes"
            />
            <p v-if="!routeLines.length && !gatewayError" class="text-sm text-muted">
              Публичные IPv4-адреса для экспорта не найдены.
            </p>

            <details v-if="routeLines.length">
              <summary class="w-fit cursor-pointer text-sm font-medium text-toned hover:text-highlighted">
                Посмотреть содержимое файла
              </summary>
              <pre class="mt-2 max-h-52 overflow-auto rounded-md bg-elevated p-3 text-xs text-toned"><code>{{ routeLines.join('\n') }}</code></pre>
            </details>

            <a href="#keenetic-import" class="inline-block text-sm text-primary hover:underline">
              Как импортировать .bat в Keenetic
            </a>
          </div>
        </UCard>
      </div>
    </section>

    <section aria-labelledby="domain-guide-title" class="mt-12 border-t border-default pt-7 sm:mt-16 sm:pt-9">
      <h2 id="domain-guide-title" class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl">
        Как узнать IP-адрес домена и настроить маршруты
      </h2>
      <div class="mt-5 grid gap-6 text-sm leading-relaxed text-toned md:grid-cols-2 md:gap-10">
        <div class="space-y-3">
          <h3 class="font-semibold text-highlighted">Как читать DNS-сводку</h3>
          <dl class="space-y-2">
            <div class="flex gap-2">
              <dt class="w-16 shrink-0 font-mono text-highlighted">A, AAAA</dt>
              <dd>IPv4 и IPv6, на которые указывает домен.</dd>
            </div>
            <div class="flex gap-2">
              <dt class="w-16 shrink-0 font-mono text-highlighted">CNAME</dt>
              <dd>Другое имя, через которое разрешается домен.</dd>
            </div>
            <div class="flex gap-2">
              <dt class="w-16 shrink-0 font-mono text-highlighted">NS</dt>
              <dd>Серверы имён, указанные для проверяемого домена.</dd>
            </div>
            <div class="flex gap-2">
              <dt class="w-16 shrink-0 font-mono text-highlighted">TTL</dt>
              <dd>Время в секундах, на которое ответ ещё можно кэшировать.</dd>
            </div>
          </dl>
          <p>
            Результаты помогают проверить DNS после смены хостинга или отдельно найти адреса API и CDN,
            если сайт открывается, а часть ресурсов не загружается.
          </p>
        </div>
        <div id="keenetic-import" class="scroll-mt-24 space-y-3">
          <h3 class="font-semibold text-highlighted">Как импортировать .bat в Keenetic</h3>
          <ol class="list-decimal space-y-1 pl-5">
            <li>Проверьте нужные домены и скачайте файл маршрутов.</li>
            <li>В веб-интерфейсе Keenetic откройте «Маршрутизация» и нажмите «Загрузить из файла».</li>
            <li>Выберите подключение, укажите файл и подтвердите загрузку.</li>
          </ol>
          <p>
            DNS может выдавать разные адреса в зависимости от региона и времени. Маршрут из файла действует
            на весь трафик к указанному IP, в том числе к другим сайтам с тем же адресом.
            Для сервисов с меняющимися IP в KeeneticOS 5 можно настроить маршруты по доменным именам.
          </p>
        </div>
      </div>
    </section>
  </UContainer>
</template>

<script setup lang="ts">
import {
  collectLookupHosts,
  createKeeneticRoutes,
  isInstagramHostname,
  isKeeneticGateway,
  lookupDomain,
  maxLookupHosts,
  normalizeHostname,
  type DomainLookup,
} from '~/utils/domain-routes'

definePageMeta({ mainPadding: false })

const pageTitle = 'IP-адреса и маршруты домена'
const pageDescription = 'Поиск IPv4 и IPv6 по домену, DNS-записи и экспорт статических маршрутов в .bat для Keenetic.'
const { siteUrl } = useRuntimeConfig().public
const pageUrl = `${siteUrl}/tools/domain-routes/`
const breadcrumbs = [
  { label: 'Главная', to: '/' },
  { label: 'Инструменты', to: '/tools/' },
  { label: pageTitle },
]

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
  ogUrl: pageUrl,
  twitterCard: 'summary',
})
useHead({ link: [{ rel: 'canonical', href: pageUrl }] })

const domain = ref('')
const extraDomains = ref('')
const includeInstagram = ref(true)
const gateway = ref('0.0.0.0')
const domainError = ref('')
const extraError = ref('')
const loading = ref(false)
const summary = shallowRef<{ host: string; results: DomainLookup[]; checkedAt: string }>()

const showInstagramOption = computed(() => isInstagramHostname(normalizeHostname(domain.value)))
const records = computed(() => summary.value?.results.flatMap((result) => result.records) ?? [])
const ipv4Addresses = computed(() => [...new Set(records.value.filter((record) => record.type === 'A').map((record) => record.value))])
const ipv6Count = computed(() => new Set(records.value.filter((record) => record.type === 'AAAA').map((record) => record.value)).size)
const hasLookupErrors = computed(() => summary.value?.results.some((result) => result.failedTypes.length))
const gatewayError = computed(() => isKeeneticGateway(gateway.value) ? '' : 'Введите адрес IPv4-шлюза или 0.0.0.0 для выбранного подключения.')
const routeLines = computed(() => createKeeneticRoutes(ipv4Addresses.value, gateway.value))

async function runLookup() {
  if (loading.value) return

  const host = normalizeHostname(domain.value)
  domainError.value = host ? '' : 'Введите домен или HTTP(S)-адрес, например instagram.com.'
  const extraTokens = extraDomains.value.split(/[\s,;]+/u).filter(Boolean)
  const extra = extraTokens.map(normalizeHostname)
  const invalidIndex = extra.indexOf('')
  extraError.value = invalidIndex < 0 ? '' : `Проверьте адрес «${extraTokens[invalidIndex]}».`
  if (domainError.value || extraError.value) return

  const hosts = collectLookupHosts(host, extra, showInstagramOption.value && includeInstagram.value)
  if (hosts.length > maxLookupHosts) {
    extraError.value = `Сократите список до ${maxLookupHosts} имён с учётом автоматически добавленных.`
    return
  }

  summary.value = undefined
  loading.value = true
  try {
    const rootHost = host.startsWith('www.') ? host.slice(4) : host
    const results = await Promise.all(hosts.map((name) => lookupDomain(name, name === host || name === rootHost)))
    summary.value = { host, results, checkedAt: new Date().toLocaleString('ru-RU') }
  } finally {
    loading.value = false
  }
}

function downloadRoutes() {
  if (!summary.value || !routeLines.value.length) return

  const file = new Blob([`${routeLines.value.join('\r\n')}\r\n`], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = `keenetic-${summary.value.host.slice(0, 100)}.bat`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>
