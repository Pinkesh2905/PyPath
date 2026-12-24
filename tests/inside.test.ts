import { describe, expect, it } from 'vitest'
import { chunkWords, cosine, fuse, mergeStages, softmax } from '../src/lib/llm.ts'
import { rowWidth } from '../src/lib/tower.ts'
import { lessonFiles } from './lessons.ts'

/** The 3D card "Look inside". Its numbers must be true, not only pretty. */
const ai = lessonFiles.map((l) => l.data).filter((l) => l.path !== 'python' && l.path !== 'django')
const items = (id: string, floor: number) => ai.find((l) => l.id === id)!.inside!.floors[floor]!.items
const two = (x: number) => x.toFixed(2)

describe('every AI lesson', () => {
  it.each(ai.map((l) => [l.id, l] as const))('%s has a tower that fits on the phone', (_, lesson) => {
    const floors = lesson.inside!.floors
    floors.forEach((floor, i) => {
      expect(rowWidth(floor.items), `${floor.name} is too wide`).toBeLessThanOrEqual(300)
      expect(floor.say.split('`').length % 2, floor.say).toBe(1)
      for (const item of floor.items) {
        expect(item.t || item.bars, `${floor.name} has an empty block`).toBeTruthy()
        for (const k of item.from ?? []) expect(k, floor.name).toBeLessThan(i ? floors[i - 1]!.items.length : 0)
      }
    })
    expect(floors.some((f) => f.items.some((item) => item.on))).toBe(true)
  })
})

describe('the numbers are right', () => {
  it('training: guesses, errors, slope and the first step', () => {
    const slope = [1, 2, 3].reduce((sum, x) => sum + 2 * x * (0 * x - 2 * x), 0) / 3
    expect(items('ai-basics-03-training', 2).map((i) => i.t)).toEqual([1, 2, 3].map((x) => String(-2 * x)))
    expect(items('ai-basics-03-training', 3)[0]!.t).toBe(two(slope))
    expect(items('ai-basics-03-training', 4)[0]!.t).toBe(`w = ${two(0 - 0.1 * slope)}`)
  })
  it('tokens: the real pairs of hug, pug and hugs', () => {
    const stages = mergeStages(['hug', 'pug', 'hugs'], 2)
    const words = ['hug', 'pug', 'hugs']
    for (const { t, sub } of items('llms-02-tokens', 1)) expect(sub).toMatch(`${words.filter((w) => w.includes(t.replace(' ', ''))).length} time`)
    expect(items('llms-02-tokens', 2).map((i) => i.t)).toEqual(stages[1]!.tokens[2])
    expect(items('llms-02-tokens', 3).map((i) => i.t)).toEqual(stages[2]!.tokens[2])
  })
  it('embeddings: dot product, then cosine', () => {
    const [refund, money, password] = items('llms-03-embeddings', 1).map((i) => i.bars!)
    const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0)
    expect(items('llms-03-embeddings', 2).map((i) => i.t)).toEqual([two(dot(refund!, money!)), two(dot(refund!, password!))])
    expect(items('llms-03-embeddings', 3).map((i) => i.t)).toEqual([two(cosine(refund!, money!)), two(cosine(refund!, password!))])
  })
  it('attention: softmax of the scores', () => {
    expect(items('llms-04-attention', 3).map((i) => i.t)).toEqual(softmax(items('llms-04-attention', 2).map((i) => Number(i.t))).map(two))
  })
  it('temperature: low and high', () => {
    const scores = items('llms-05-temperature', 0).map((i) => Number(i.sub))
    expect(items('llms-05-temperature', 1).map((i) => Number(i.sub))).toEqual(scores.map((s) => s / 0.5))
    expect(items('llms-05-temperature', 2).map((i) => i.sub)).toEqual(softmax(scores, 0.5).map(two))
    expect(items('llms-05-temperature', 3).map((i) => i.sub)).toEqual(softmax(scores, 2).map(two))
  })
  it('chunks: where the cuts are', () => {
    const cuts = chunkWords('bring it back within thirty days and get your money back'.split(' '), 5, 2)
    expect(items('rag-02-chunking', 1).map((i) => i.t)).toEqual(cuts.map((c) => `${c.from + 1} to ${c.to}`))
  })
  it('hybrid search: the points and the order', () => {
    const points = [1 / 61 + 1 / 62, 1 / 63 + 1 / 61, 1 / 62, 1 / 63]
    expect(items('rag-04-hybrid', 3).map((i) => i.sub)).toEqual(points.map((p) => p.toFixed(4)))
    expect(fuse([['E42', 'V3', 'Card'], ['Card', 'E42', 'Bank']])).toEqual(['E42', 'Card', 'V3', 'Bank'])
  })
})
