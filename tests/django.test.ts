/**
 * Proves every Django lesson with real Django. Django runs here, in the tests on the laptop. It never runs on the phone:
 * the app shows the answers that were recorded and checked here.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadPyodide } from 'pyodide'
import { beforeAll, describe, expect, it } from 'vitest'
import wheels from '../scripts/django-wheels.json'
import { DJANGO_VERSION } from '../src/content/django.ts'
import { checkExercise, type Runner } from './check.ts'
import { lessonFiles } from './lessons.ts'

const root = join(import.meta.dirname, '..')
const proof = (name: string) => join(root, 'tests', 'django', `${name}.py`)
let py: Awaited<ReturnType<typeof loadPyodide>>

beforeAll(async () => {
  py = await loadPyodide()
  for (const { file } of wheels) py.unpackArchive(new Uint8Array(readFileSync(join(root, '.tools', 'wheels', file))), 'whl')
  py.runPython(readFileSync(proof('_site'), 'utf8'))
})

const visit: Runner = (code, request) => {
  if (!request) throw new Error('Django code needs a request, like "/books/5/"')
  return py.globals.get('visit')(code, request) ?? null
}

it('the version in the app is the version we tested', () => {
  expect(py.runPython('django.get_version()')).toMatch(new RegExp(`^${DJANGO_VERSION}\\.`))
})

describe.each(lessonFiles.filter(({ data }) => data.path === 'django'))('$file', ({ data }) => {
  it('the example gives this answer', () => expect(visit(data.example.code, data.example.request)).toBe(data.example.expectedOutput))

  it.each(data.exercises)('$id', (exercise) => checkExercise(exercise, visit))

  it('the visual is true', () => {
    const { visual } = data
    if (visual.kind === 'url-match') {
      const match = py.globals.get('match')
      for (const t of visual.tries) expect(match(py.toPy(visual.patterns), t.url).toJs(), t.url).toEqual([t.match ?? undefined, t.gets ?? undefined])
    } else expect(existsSync(proof(data.id)), `write tests/django/${data.id}.py to prove this visual`).toBe(true)
  })

  it.runIf(existsSync(proof(data.id)))('the claims in the text are true', () => {
    const scope = py.toPy({ lesson: data })
    scope.update(py.globals)
    py.runPython(readFileSync(proof(data.id), 'utf8'), { globals: scope })
  })
})
