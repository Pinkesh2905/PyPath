/**
 * Runs every Python snippet in every lesson, with the same Python the app ships.
 * If a lesson says "this prints X", this file proves it.
 */
import { loadPyodide } from 'pyodide'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Visual } from '../src/content/schema.ts'
import { cosine, fuse, mergeStages, monthlyCost, searchChunks, softmax } from '../src/lib/llm.ts'
import { curveError, fitCurve, lineError, scores, trainStep } from '../src/lib/ml.ts'
import { HARNESS, MAX_OUTPUT_CHARS, type HarnessResult } from '../src/python/harness.ts'
import { checkExercise, type Runner } from './check.ts'
import { lessonFiles } from './lessons.ts'

let runRaw: (code: string, emit: (text: string) => void, limit: number) => string

beforeAll(async () => {
  const pyodide = await loadPyodide()
  pyodide.runPython(HARNESS)
  runRaw = pyodide.globals.get('_pypath_run')
})

function run(code: string) {
  let output = ''
  const result = JSON.parse(runRaw(code, (text) => (output += text), MAX_OUTPUT_CHARS)) as HarnessResult
  return { ...result, output: output.replace(/\n$/, '') }
}

/** Runs code that must work, and returns what it printed. */
function runOk(code: string) {
  const { error, output } = run(code)
  expect(error, code).toBeNull()
  return output
}

const runner: Runner = (code) => {
  const { error, output } = run(code)
  return error ? null : output
}

function checkVisual(visual: Visual) {
  switch (visual.kind) {
    case 'memory-steps': {
      visual.steps.forEach((step, i) => {
        const names = Object.keys(step.names)
        const probe = names.map((n) => `print(type(${n}).__name__, repr(${n}), sep="|")`)
        const shared = `print(*[int(p is q) for p in [${names}] for q in [${names}]])`
        const code = [...visual.steps.slice(0, i + 1).map((s) => s.code), ...probe, shared].join('\n')
        const targets = Object.values(step.names)
        const expected = [
          ...targets.map((id) => {
            const object = step.objects.find((o) => o.id === id)!
            return `${object.type}|${object.value}`
          }),
          targets.flatMap((p) => targets.map((q) => Number(p === q))).join(' '),
        ].join('\n')
        expect(runOk(code), step.code).toBe(expected)
      })
      return
    }
    case 'change-it':
      for (const item of visual.items) {
        const code = [
          `${item.name} = ${item.before}`,
          `old = ${item.name}`,
          `print(repr(${item.name}))`,
          item.action,
          `print(type(${item.name}).__name__, repr(${item.name}), ${item.name} is old, sep="|")`,
        ].join('\n')
        const same = item.sameObject ? 'True' : 'False'
        expect(runOk(code), item.action).toBe(`${item.before}\n${item.type}|${item.after}|${same}`)
      }
      return
    case 'same-or-equal': {
      // The app says "equal" when type and value match, and "same" when both tags are on one object.
      const setup = visual.objects.map((o, i) => `o${i} = ${o.value}`)
      visual.objects.forEach((p, i) =>
        visual.objects.forEach((q, j) => {
          const equal = p.type === q.type && p.value === q.value
          const word = (v: boolean) => (v ? 'True' : 'False')
          expect(runOk([...setup, `print(o${i} == o${j}, o${i} is o${j})`].join('\n'))).toBe(`${word(equal)} ${word(i === j)}`)
        }),
      )
      visual.objects.forEach((o, i) =>
        expect(runOk([...setup, `print(type(o${i}).__name__, repr(o${i}), sep="|")`].join('\n'))).toBe(`${o.type}|${o.value}`),
      )
      return
    }
    case 'train-line': {
      const weights = [0]
      for (let i = 0; i < visual.steps; i++) weights.push(trainStep(weights.at(-1)!, visual.points, visual.rate))
      const errors = weights.map((w) => lineError(w, visual.points))
      for (let i = 1; i < errors.length; i++) expect(errors[i], `error after step ${i}`).toBeLessThan(errors[i - 1]!)
      // Finished means: within 2% of the best possible line.
      const best = visual.points.reduce((s, [x, y]) => s + x * y, 0) / visual.points.reduce((s, [x]) => s + x * x, 0)
      expect(Math.abs(weights.at(-1)! - best) / best).toBeLessThan(0.02)
      return
    }
    case 'fit-curve': {
      const errors = Array.from({ length: visual.maxDegree }, (_, i) => {
        const curve = fitCurve(visual.train, i + 1)
        return { seen: curveError(curve, visual.train), fresh: curveError(curve, visual.test) }
      })
      errors.slice(1).forEach((e, i) => {
        expect(e.seen, 'more wiggle always fits the seen points better').toBeLessThan(errors[i]!.seen)
        if (i + 2 > visual.best) expect(e.fresh, 'after the best level, new points get worse').toBeGreaterThan(errors[i]!.fresh)
        else expect(e.fresh).toBeLessThan(errors[i]!.fresh)
      })
      return
    }
    case 'threshold': {
      const at = (cut: number) => scores(visual.items, cut)
      for (const cut of [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35]) expect(at(cut).recall, `recall at ${cut}`).toBe(1)
      for (const cut of [0.7, 0.75, 0.8, 0.85, 0.9, 0.95]) {
        expect(at(cut).precision, `precision at ${cut}`).toBe(1)
        expect(at(cut).recall!).toBeLessThan(1)
      }
      for (const cut of [0.45, 0.5, 0.55]) expect(at(cut)).toMatchObject({ fn: expect.any(Number) })
      expect(at(0.5).fp > 0 && at(0.5).fn > 0, 'both kinds of mistakes in the middle').toBe(true)
      return
    }
    case 'sort-bins':
      return // Checked for unknown bins in schema.test.ts. Facts come from the lesson's sources.
    case 'journey':
      expect(visual.note, 'say what is simulated').toBeTruthy()
      return
    case 'next-token':
      for (const step of visual.steps) {
        const sum = step.reduce((all, o) => all + o.chance, 0)
        expect(sum, 'other tokens need a chance too').toBeLessThanOrEqual(100)
        expect(new Set(step.map((o) => o.text)).size).toBe(step.length)
      }
      return
    case 'merge-tokens': {
      const stages = mergeStages(visual.words, visual.merges)
      expect(stages.length, 'every join finds a pair').toBe(visual.merges + 1)
      stages.slice(1).forEach((stage, i) => {
        expect(stage.tokens.flat().length).toBeLessThan(stages[i]!.tokens.flat().length)
        expect(stage.tokens.map((t) => t.join(''))).toEqual(visual.words)
      })
      return
    }
    case 'meaning-map':
      for (const q of visual.queries) {
        const ranked = [...visual.points].sort((a, b) => cosine(q.at, b.at) - cosine(q.at, a.at))
        expect(ranked[0]!.text, q.text).toBe(q.best)
      }
      return
    case 'attention':
      for (const look of visual.looks) {
        expect(look.weights).toHaveLength(visual.words.length)
        expect(look.weights.reduce((a, b) => a + b, 0), visual.words[look.from]).toBeCloseTo(1, 5)
      }
      return
    case 'temperature': {
      const scores = visual.options.map((o) => o.score)
      const best = scores.indexOf(Math.max(...scores))
      const [cold, normal, hot] = [0.1, 1, 3].map((t) => softmax(scores, t)[best]!)
      expect(cold).toBeGreaterThan(0.95)
      expect(normal! < cold! && hot! < normal!, 'more heat, less sure').toBe(true)
      return
    }
    case 'chunker': {
      expect(visual.text).toContain(visual.answer)
      const states = (overlap: number) => visual.sizes.map((s) => searchChunks(visual.text, visual.question, visual.answer, s, Math.floor(s * overlap)).state)
      const [plain, overlapped] = [states(0), states(0.25)]
      expect(plain[0]).toBe('cut')
      expect(plain.at(-1)).toBe('big')
      expect(plain).toContain('good')
      expect(plain.some((s, i) => s === 'cut' && overlapped[i] === 'good'), 'overlap saves one size').toBe(true)
      return
    }
    case 'rank-fusion': {
      const useful = (order: string[]) => order.slice(0, 3).filter((id) => visual.docs.find((d) => d.id === id)!.useful).length
      const both = useful(fuse([visual.keyword, visual.vector]))
      expect(both).toBe(3)
      expect(useful(visual.keyword)).toBeLessThan(both)
      expect(useful(visual.vector)).toBeLessThan(both)
      return
    }
    case 'token-bill':
      expect(monthlyCost(1000, 2000, 300, 1, 5)).toBe(105)
      return
    case 'url-match':
      throw new Error(`${visual.kind} is a Django visual`)
  }
}

describe.each(lessonFiles.filter(({ data }) => data.path !== 'django'))('$file', ({ data }) => {
  it('visual matches real Python and maths', () => checkVisual(data.visual))

  it.runIf(data.example.runnable)('example prints what the lesson says', () => {
    expect(runOk(data.example.code)).toBe(data.example.expectedOutput)
  })

  it.each(data.exercises)('$id', (exercise) => checkExercise(exercise, runner))
})

describe('the runner', () => {
  it('reports the line of an error, and keeps earlier output', () => {
    const { output, error } = run('print("start")\nx = 1 / 0')
    expect(output).toBe('start')
    expect(error).toEqual({ type: 'ZeroDivisionError', message: 'division by zero', line: 2 })
  })

  it('reports syntax errors', () => {
    expect(run('x = 1\nif x = 2:\n    pass').error).toMatchObject({ type: 'SyntaxError', line: 2 })
  })

  it('cuts very long output', () => {
    const { output, truncated } = run('for i in range(100000): print(i)')
    expect(truncated).toBe(true)
    expect(output.length).toBeLessThanOrEqual(MAX_OUTPUT_CHARS)
  })

  it('does not leak variables from one run to the next', () => {
    run('secret = 1')
    expect(run('print(secret)').error?.type).toBe('NameError')
  })

  it('explains that input() is not available', () => {
    expect(run('input("Name? ")').error?.message).toContain('does not work inside PyPath')
  })
})
