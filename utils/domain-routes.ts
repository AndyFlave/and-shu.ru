export const maxLookupHosts = 12

const instagramHosts = [
  'instagram.com',
  'www.instagram.com',
  'i.instagram.com',
  'graph.instagram.com',
  'static.cdninstagram.com',
  'scontent.cdninstagram.com',
  'instagr.am',
  'ig.me',
]

const dnsRecordTypes = { 1: 'A', 2: 'NS', 5: 'CNAME', 28: 'AAAA' } as const
type DnsRecordType = (typeof dnsRecordTypes)[keyof typeof dnsRecordTypes]
type DnsQueryType = Exclude<DnsRecordType, 'CNAME'>

interface DnsRecord {
  name: string
  type: DnsRecordType
  value: string
  ttl: number
}

export interface DomainLookup {
  host: string
  records: DnsRecord[]
  failedTypes: DnsQueryType[]
  notFound: boolean
}

function isIpv4(value: string) {
  const octets = value.split('.')
  return octets.length === 4 && octets.every(
    (octet) => /^(0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255,
  )
}

export function isKeeneticGateway(value: string) {
  if (!isIpv4(value)) return false
  if (value === '0.0.0.0') return true

  const first = Number(value.split('.')[0])
  return first > 0 && first !== 127 && first < 224
}

export function normalizeHostname(value: string) {
  const input = value.trim()
  if (!input || /[\s\\]/u.test(input)) return ''

  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `https://${input}`)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return ''

    const host = url.hostname.replace(/\.$/, '').toLowerCase()
    const labels = host.split('.')
    if (host.length > 253 || labels.length < 2 || isIpv4(host)) return ''
    return labels.every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(label))
      ? host
      : ''
  } catch {
    return ''
  }
}

export function isInstagramHostname(host: string) {
  return instagramHosts.includes(host) || host === 'cdninstagram.com'
    || host.endsWith('.instagram.com') || host.endsWith('.cdninstagram.com')
}

export function collectLookupHosts(primary: string, extra: string[], includeInstagram: boolean) {
  const hosts = new Set([primary])
  if (primary.startsWith('www.') && primary.split('.').length > 2) {
    hosts.add(primary.slice(4))
  } else if (primary.split('.').length === 2 && primary.length <= 249) {
    hosts.add(`www.${primary}`)
  }
  if (includeInstagram) {
    for (const host of instagramHosts) hosts.add(host)
  }
  for (const host of extra) hosts.add(host)
  return [...hosts]
}

function parseDnsRecord(value: unknown): DnsRecord | undefined {
  if (!value || typeof value !== 'object') return
  const { name, type, data, TTL } = value as Record<string, unknown>
  if (
    typeof name !== 'string' || typeof data !== 'string' || typeof type !== 'number'
    || typeof TTL !== 'number' || !Number.isInteger(TTL) || TTL < 0
  ) return

  const recordType = dnsRecordTypes[type as keyof typeof dnsRecordTypes]
  const owner = normalizeHostname(name)
  if (!recordType || !owner) return

  let result = data
  if (recordType === 'A') {
    if (!isIpv4(result)) return
  } else if (recordType === 'AAAA') {
    if (!result.includes(':') || !/^[a-f\d:.]+$/i.test(result)) return
    try {
      result = new URL(`https://[${result}]`).hostname.slice(1, -1)
    } catch {
      return
    }
  } else {
    result = normalizeHostname(result)
    if (!result) return
  }

  return { name: owner, type: recordType, ttl: TTL, value: result }
}

async function queryDns(host: string, type: DnsQueryType) {
  const url = new URL('https://dns.google/resolve')
  url.search = new URLSearchParams({ name: host, type, edns_client_subnet: '0.0.0.0/0' }).toString()

  const response = await fetch(url, {
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`DNS HTTP ${response.status}`)

  const { Status, TC, Answer } = await response.json() as { Status?: number; TC?: boolean; Answer?: unknown[] }
  if ((Status !== 0 && Status !== 3) || TC || (Answer !== undefined && !Array.isArray(Answer))) {
    throw new Error(`DNS status ${Status}`)
  }

  const notFound = Status === 3
  const records = (Answer ?? []).flatMap((answer) => {
    const record = parseDnsRecord(answer)
    return record && (!notFound || record.type === 'CNAME') ? [record] : []
  })
  return { records, notFound }
}

export async function lookupDomain(host: string, includeNs: boolean): Promise<DomainLookup> {
  const types: DnsQueryType[] = includeNs ? ['A', 'AAAA', 'NS'] : ['A', 'AAAA']
  const responses = await Promise.allSettled(types.map((type) => queryDns(host, type)))
  const uniqueRecords = new Map<string, DnsRecord>()
  const failedTypes: DnsQueryType[] = []

  for (const [index, response] of responses.entries()) {
    if (response.status === 'rejected') {
      failedTypes.push(types[index]!)
      continue
    }
    for (const record of response.value.records) {
      const key = `${record.type}:${record.name}:${record.value}`
      const previous = uniqueRecords.get(key)
      if (!previous || record.ttl < previous.ttl) uniqueRecords.set(key, record)
    }
  }

  const addressAnswers = responses.slice(0, 2).filter((response) => response.status === 'fulfilled')
  return {
    host,
    records: [...uniqueRecords.values()],
    failedTypes,
    notFound: addressAnswers.length > 0 && addressAnswers.every((response) => response.value.notFound),
  }
}

function isPublicIpv4(value: string) {
  if (!isIpv4(value)) return false
  const [first = 0, second = 0, third = 0, fourth = 0] = value.split('.').map(Number)
  return first > 0 && first < 224 && first !== 10 && first !== 127
    && !(first === 100 && second >= 64 && second <= 127)
    && !(first === 169 && second === 254)
    && !(first === 172 && second >= 16 && second <= 31)
    && !(first === 192 && second === 0 && third === 0 && fourth !== 9 && fourth !== 10)
    && !(first === 192 && second === 0 && third === 2)
    && !(first === 192 && second === 88 && third === 99)
    && !(first === 192 && second === 168)
    && !(first === 198 && (second === 18 || second === 19 || (second === 51 && third === 100)))
    && !(first === 203 && second === 0 && third === 113)
}

export function createKeeneticRoutes(addresses: string[], gateway: string) {
  if (!isKeeneticGateway(gateway)) return []
  const publicAddresses = [...new Set(addresses.filter(isPublicIpv4))].sort()
  return publicAddresses.map((address) => `route ADD ${address} MASK 255.255.255.255 ${gateway}`)
}
