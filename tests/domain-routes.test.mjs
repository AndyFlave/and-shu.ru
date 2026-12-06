import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  collectLookupHosts,
  createKeeneticRoutes,
  isInstagramHostname,
  isKeeneticGateway,
  lookupDomain,
  normalizeHostname,
} from '../utils/domain-routes.ts'

test('normalizes domains and URL hosts without sending the path or an IP literal', () => {
  assert.equal(normalizeHostname(' https://Пример.рф:443/page?q=1#detail '), 'xn--e1afmkfd.xn--p1ai')
  assert.equal(normalizeHostname('EXAMPLE.com.'), 'example.com')
  assert.equal(normalizeHostname('example.com/?next=https://another.example'), 'example.com')

  for (const value of ['127.1', '[::1]', 'localhost', 'example..com', 'https://user:pass@example.com', 'ftp://example.com']) {
    assert.equal(normalizeHostname(value), '', value)
  }
})

test('deduplicates host aliases and limits the Instagram preset to its own hostnames', () => {
  assert.deepEqual(collectLookupHosts('example.com', ['www.example.com', 'api.example.com'], false), [
    'example.com', 'www.example.com', 'api.example.com',
  ])
  assert.deepEqual(collectLookupHosts('www.example.co.uk', [], false), ['www.example.co.uk', 'example.co.uk'])
  assert.equal(isInstagramHostname('static.cdninstagram.com'), true)
  assert.equal(isInstagramHostname('instagram.com.example'), false)
  assert.ok(collectLookupHosts('instagram.com', ['graph.instagram.com'], true).includes('scontent.cdninstagram.com'))
})

test('exports public IPv4 addresses once and ignores invalid command arguments', () => {
  const addresses = [
    '8.8.8.8', '8.8.8.8', '192.0.0.9', '192.0.0.10', '192.0.0.11',
    '10.0.0.1', '100.64.0.1', '192.88.99.1', '198.51.100.1', '203.0.113.1',
    '2001:4860::1', '1.1.1.1\r\nwhoami',
  ]
  assert.deepEqual(createKeeneticRoutes(addresses, '192.168.1.1'), [
    'route ADD 192.0.0.10 MASK 255.255.255.255 192.168.1.1',
    'route ADD 192.0.0.9 MASK 255.255.255.255 192.168.1.1',
    'route ADD 8.8.8.8 MASK 255.255.255.255 192.168.1.1',
  ])
  assert.deepEqual(createKeeneticRoutes(['8.8.8.8'], '0.0.0.0'), [
    'route ADD 8.8.8.8 MASK 255.255.255.255 0.0.0.0',
  ])
  for (const gateway of ['0.1.2.3', '127.0.0.1', '224.0.0.1', '255.255.255.255', '0.0.0.0 & whoami']) {
    assert.equal(isKeeneticGateway(gateway), false, gateway)
    assert.deepEqual(createKeeneticRoutes(addresses, gateway), [])
  }
})

test('merges DNS answers, normalizes IPv6, and keeps addresses when NS fails', async (context) => {
  const alias = { name: 'example.com.', type: 5, data: 'cdn.example.com.', TTL: 120 }
  const responses = {
    A: Response.json({ Status: 0, Answer: [
      alias,
      { name: 'cdn.example.com.', type: 1, data: '8.8.8.8', TTL: 60 },
      { name: 'cdn.example.com.', type: 1, data: '8.8.8.8 & whoami', TTL: 60 },
    ] }),
    AAAA: Response.json({ Status: 0, Answer: [
      { ...alias, TTL: 90 },
      { name: 'cdn.example.com.', type: 28, data: '2001:4860:0:0:0:0:0:1', TTL: 60 },
    ] }),
    NS: Response.json({ Status: 2 }),
  }

  const fetchMock = context.mock.method(globalThis, 'fetch', async (url) => responses[url.searchParams.get('type')])
  const result = await lookupDomain('example.com', true)

  assert.deepEqual(result.records.map(({ type, value, ttl }) => [type, value, ttl]), [
    ['CNAME', 'cdn.example.com', 90], ['A', '8.8.8.8', 60], ['AAAA', '2001:4860::1', 60],
  ])
  assert.deepEqual(result.failedTypes, ['NS'])
  assert.equal(result.notFound, false)
  assert.equal(fetchMock.mock.callCount(), 3)
  for (const { arguments: [url, options] } of fetchMock.mock.calls) {
    assert.equal(url.origin, 'https://dns.google')
    assert.equal(url.searchParams.get('name'), 'example.com')
    assert.equal(url.searchParams.get('edns_client_subnet'), '0.0.0.0/0')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.referrerPolicy, 'no-referrer')
  }
})

test('distinguishes a missing CNAME target from a failed or empty address query', async (context) => {
  context.mock.method(globalThis, 'fetch', async (url) => {
    const type = url.searchParams.get('type')
    if (type !== 'A') return new Response(null, { status: 503 })
    return Response.json({ Status: 3, Answer: [
      { name: 'example.com.', type: 5, data: 'missing.example.com.', TTL: 60 },
    ] })
  })

  const result = await lookupDomain('example.com', true)
  assert.equal(result.notFound, true)
  assert.deepEqual(result.failedTypes, ['AAAA', 'NS'])
  assert.deepEqual(result.records, [{ name: 'example.com', type: 'CNAME', value: 'missing.example.com', ttl: 60 }])
})

test('marks truncated and malformed DNS answers as failures', async (context) => {
  context.mock.method(globalThis, 'fetch', async (url) => {
    const type = url.searchParams.get('type')
    if (type === 'NS') return Response.json({ Status: 0 })
    if (type === 'AAAA') return Response.json({ Status: 0, Answer: 'invalid' })
    return Response.json({ Status: 0, TC: true, Answer: [
      { name: 'example.com.', type: 1, data: '8.8.8.8', TTL: 60 },
    ] })
  })

  const result = await lookupDomain('example.com', true)
  assert.equal(result.notFound, false)
  assert.deepEqual(result.records, [])
  assert.deepEqual(result.failedTypes, ['A', 'AAAA'])
})
