import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'

const root = new URL('../../public/games/meh-na-meh/', import.meta.url)
const readSource = path => readFileSync(new URL(path, root), 'utf8')
const scripts = [...readSource('index.html').matchAll(/<script defer src="([^\"]+)"/g)].map(([, path]) => path.split('?')[0])
const context = createContext({ Image: class {}, matchMedia: () => ({ matches: false }) })
for (const script of scripts.slice(0, scripts.indexOf('game.js'))) {
  runInContext(readSource(script), context, { filename: script })
}
const groups = runInContext('[...fighterArtImages].map(([id, images]) => [id, [...images.keys()]])', context)
mkdirSync(new URL('assets/packs/', root), { recursive: true })
for (const [id, sources] of groups) {
  const entries = []
  const images = []
  let offset = 0
  for (const source of sources.sort()) {
    if (!/^assets\/[^/\\]+\.webp$/.test(source)) throw new Error('Unexpected image path: ' + source)
    const data = readFileSync(new URL(source, root))
    entries.push([source, offset, data.length])
    images.push(data)
    offset += data.length
  }
  const header = Buffer.from(JSON.stringify(entries))
  const length = Buffer.alloc(4)
  length.writeUInt32LE(header.length)
  const pack = Buffer.concat([length, header, ...images])
  writeFileSync(new URL('assets/packs/' + id + '.bin', root), pack)
  console.log(id, entries.length, pack.length)
}
