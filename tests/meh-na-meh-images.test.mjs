import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createContext, runInContext } from 'node:vm'

const source = readFileSync(new URL('../public/games/meh-na-meh/image-loader.js', import.meta.url), 'utf8')
const flush = () => new Promise(resolve => setImmediate(resolve))

function createLoader() {
  const requests = []
  const revoked = []
  let objectUrlNumber = 0
  const context = createContext({
    Image: class {
      src = ''
      decode() {
        return new Promise((resolve, reject) => requests.push({ path: this.src, resolve, reject }))
      }
      removeAttribute() { this.src = '' }
    },
    URL: {
      createObjectURL: () => 'blob:test-' + ++objectUrlNumber,
      revokeObjectURL: url => revoked.push(url),
    },
  })
  runInContext(source, context)
  return {
    requests,
    revoked,
    create: runInContext('createGameImage', context),
    load: runInContext('loadGameImage', context),
    loadPacked: runInContext('queueGameImage', context),
    release: runInContext('releaseGameImage', context),
  }
}

test('only requested art loads, with a bounded queue and shared in-flight requests', async () => {
  const { requests, create, load } = createLoader()
  const images = Array.from({ length: 10 }, (_, index) => create(`assets/${index}.webp`))
  assert.equal(requests.length, 0)
  assert.ok(images.every(image => image.src === ''))
  const loading = images.slice(0, 9).map(load)
  assert.equal(load(images[0]), loading[0])
  assert.equal(requests.length, 6)
  requests[0].resolve()
  await flush()
  assert.equal(requests.length, 7)
  for (const request of requests.slice(1)) request.resolve()
  await flush()
  assert.equal(requests.length, 9)
  for (const request of requests.slice(7)) request.resolve()
  await Promise.all(loading)
  assert.equal(load(images[0]), loading[0])
  assert.equal(images[9].src, '')
})

test('packed images share the regular decode queue and revoke object URLs when released or invalid', async () => {
  const { requests, revoked, create, load, loadPacked, release } = createLoader()
  const image = create('assets/fighter.webp')
  const packed = loadPacked(image, {})
  assert.equal(load(image),packed)
  assert.equal(requests[0].path,'blob:test-1')
  requests[0].resolve()
  await packed
  release(image)
  assert.deepEqual(revoked,['blob:test-1'])
  const retry=loadPacked(image,{})
  requests[1].reject(new Error('Invalid pack image'))
  await flush()
  assert.equal(requests[2].path,'assets/fighter.webp')
  assert.deepEqual(revoked,['blob:test-1','blob:test-2'])
  requests[2].reject(new Error('Network failed'))
  await flush()
  assert.equal(requests[3].path,'assets/fighter.webp')
  requests[3].resolve()
  await retry
})

test('refused image streams retry once and an exhausted request can be retried later', async () => {
  const { requests, create, load } = createLoader()
  const image = create('assets/fighter.webp')
  const loading = load(image)
  requests[0].reject(new Error('stream refused'))
  await flush()
  assert.equal(requests.length, 2)
  const rejected = assert.rejects(loading, /fighter\.webp/)
  requests[1].reject(new Error('stream refused'))
  await rejected
  await flush()
  const retry = load(image)
  assert.equal(requests.length, 3)
  requests[2].resolve()
  await retry
})

test('released art detaches from the image and can be loaded again', async () => {
  const { requests, create, load, release } = createLoader()
  const image = create('assets/fighter.webp')
  const first = load(image)
  requests[0].resolve()
  await first
  release(image)
  assert.equal(image.src, '')
  const second = load(image)
  assert.notEqual(second, first)
  requests[1].resolve()
  await second
  assert.equal(image.src, 'assets/fighter.webp')
})

test('leaving a selection skips its queued art and reselecting keeps the in-flight image', async () => {
  const { requests, create, load, release } = createLoader()
  const images = Array.from({ length: 7 }, (_, index) => create(`assets/${index}.webp`))
  const pending = images.map(load)
  release(images[0])
  release(images[1])
  release(images[6])
  assert.equal(load(images[1]), pending[1])
  for (const request of requests) request.resolve()
  await Promise.all(pending)
  assert.equal(requests.length, 6)
  assert.equal(images[0].src, '')
  assert.equal(images[1].src, 'assets/1.webp')
  assert.equal(images[6].src, '')
})
