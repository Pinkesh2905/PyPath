import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { lessonSchema } from '../src/content/schema.ts'
import { contentDir, lessonFiles } from './lessons.ts'

describe('lesson files', () => {
  it('exist', () => expect(lessonFiles.length).toBeGreaterThan(0))

  it.each(lessonFiles)('$file follows the strict schema', ({ data }) => {
    const result = lessonSchema.safeParse(data)
    expect(result.success ? '' : z.prettifyError(result.error)).toBe('')
  })

  it('never reuse an id', () => {
    const ids = lessonFiles.flatMap(({ data }) => [data.id, ...data.exercises.map((e) => e.id)])
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  })

  it('never share an order number inside a path', () => {
    const places = lessonFiles.map(({ data }) => `${data.path} ${data.order}`)
    expect(new Set(places).size).toBe(places.length)
  })

  it.each(lessonFiles)('$file: visuals point at objects that exist', ({ data }) => {
    const { visual } = data
    if (visual.kind === 'memory-steps') {
      for (const step of visual.steps) {
        const known = step.objects.map((o) => o.id)
        for (const target of Object.values(step.names)) expect(known).toContain(target)
      }
    }
    if (visual.kind === 'same-or-equal') {
      const known = visual.objects.map((o) => o.id)
      expect(known).toContain(visual.start.a)
      expect(known).toContain(visual.start.b)
    }
    if (visual.kind === 'sort-bins') {
      const used = new Set(visual.items.map((item) => item.bin))
      expect([...used].sort(), 'every box is used, and every card has a box').toEqual(visual.bins.map((b) => b.id).sort())
    }
  })

  it.each(lessonFiles)('$file: code marks come in pairs', ({ data }) => {
    const { example: _example, exercises, ...rest } = data
    const { question, answer, points, followUps } = rest.interview
    const parts = [rest.analogy, rest.idea, rest.atWork, ...followUps].flatMap((p) => Object.values(p))
    for (const text of [...parts, question, answer, ...points, ...exercises.map((e) => e.question)])
      expect(text.split('`').length % 2, text).toBe(1)
  })

  it('lesson.schema.json is up to date (run: .\\pypath.ps1 schema)', () => {
    const saved = JSON.parse(readFileSync(join(contentDir, 'lesson.schema.json'), 'utf8'))
    expect(saved).toEqual(JSON.parse(JSON.stringify(z.toJSONSchema(lessonSchema, { io: 'input' }))))
  })
})
