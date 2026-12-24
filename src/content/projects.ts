import { z } from 'zod'
import data from '../../content/projects.json' with { type: 'json' }
import { countWords } from './schema.ts'

const text = (max: number) => z.string().trim().min(1).refine((v) => countWords(v) <= max, `Use at most ${max} words`)
const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

/** Projects the owner builds on the laptop. Step ids are permanent: saved ticks point at them. */
export const projectSchema = z.strictObject({
  id,
  path: z.enum(['ai-basics', 'llms', 'rag', 'agents']),
  title: text(6),
  what: text(35),
  /** What an interviewer will see in it. */
  shows: text(25),
  tools: text(14),
  steps: z.array(z.strictObject({ id, text: text(28) })).min(5).max(8),
  /** How to talk about it. */
  tell: text(60),
})
export type Project = z.infer<typeof projectSchema>

export const projects = data as Project[]
