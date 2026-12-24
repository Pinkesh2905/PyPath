// Downloads the real Django for the lesson tests (never for the phone). Pinned, and checked by hash.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const PACKAGES = JSON.parse(readFileSync(new URL('./django-wheels.json', import.meta.url), 'utf8'))
const dir = new URL('../.tools/wheels/', import.meta.url)
const hash = (data) => createHash('sha256').update(data).digest('hex')
mkdirSync(dir, { recursive: true })

await Promise.all(
  PACKAGES.map(async ({ name, version, file, sha256 }) => {
    const target = new URL(file, dir)
    if (existsSync(target) && hash(readFileSync(target)) === sha256) return
    const info = await (await fetch(`https://pypi.org/pypi/${name}/${version}/json`)).json()
    const wheel = info.urls.find((u) => u.filename === file)
    const data = Buffer.from(await (await fetch(wheel.url)).arrayBuffer())
    if (hash(data) !== sha256) throw new Error(`${file} does not match its known hash`)
    writeFileSync(target, data)
    console.log('Downloaded', file)
  }),
)
