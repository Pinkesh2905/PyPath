import { z } from 'zod'

/**
 * Progress as a file. Loading a file only adds: it never deletes and never makes a result worse.
 */
const time = z.number()
const lesson = z.object({
  lessonId: z.string(),
  card: z.number(),
  completedAt: time.nullable(),
  updatedAt: time,
  stars: z.number().optional(),
  tries: z.record(z.string(), z.boolean()).optional(),
})
const day = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  seconds: z.number(),
  finished: z.boolean(),
  lessons: z.number().optional(),
  right: z.number().optional(),
  reviews: z.number().optional(),
  spoken: z.number().optional(),
})
export const backupSchema = z.object({
  app: z.literal('pypath'),
  version: z.literal(3),
  savedAt: time,
  lessons: z.array(lesson),
  answers: z.array(z.object({ exerciseId: z.string(), lessonId: z.string(), firstTry: z.boolean(), at: time })),
  rewards: z.array(z.object({ key: z.string(), steps: z.number(), at: time })),
  days: z.array(day),
  checkpoints: z.array(z.object({ id: z.string(), lanterns: z.number(), passedAt: time })),
  spoken: z.array(z.object({ lessonId: z.string(), said: z.number(), at: time })),
  rounds: z.array(z.object({ kind: z.enum(['phone', 'technical', 'final']), said: z.number(), of: z.number(), at: time })),
  ticks: z.array(z.object({ id: z.string(), at: time })),
})
export type Backup = z.infer<typeof backupSchema>

/** Rows from both sides. When both have a row with the same key, `join` makes one of them. */
function union<T>(mine: T[], theirs: T[], key: (row: T) => string, join: (a: T, b: T) => T = (a) => a) {
  const rows = new Map(mine.map((row) => [key(row), row]))
  for (const row of theirs) {
    const old = rows.get(key(row))
    rows.set(key(row), old ? join(old, row) : row)
  }
  return [...rows.values()]
}

const max = (a?: number, b?: number) => (a === undefined && b === undefined ? undefined : Math.max(a ?? 0, b ?? 0))
const first = (a: number | null, b: number | null) => (a && b ? Math.min(a, b) : (a ?? b))
const byTime = <T extends { at: number }>(rows: T[]) => rows.sort((a, b) => a.at - b.at)

export function mergeBackups(mine: Backup, theirs: Backup): Backup {
  return {
    ...mine,
    lessons: union(mine.lessons, theirs.lessons, (l) => l.lessonId, (a, b) => {
      const newer = b.updatedAt > a.updatedAt ? b : a
      const stars = max(a.stars, b.stars)
      return { ...newer, completedAt: first(a.completedAt, b.completedAt), ...(stars === undefined ? {} : { stars }) }
    }),
    answers: byTime(union(mine.answers, theirs.answers, (a) => `${a.exerciseId} ${a.at}`)),
    rewards: union(mine.rewards, theirs.rewards, (r) => r.key),
    days: union(mine.days, theirs.days, (d) => d.day, (a, b) => {
      const joined: Backup['days'][number] = { day: a.day, seconds: Math.max(a.seconds, b.seconds), finished: a.finished || b.finished }
      for (const name of ['lessons', 'right', 'reviews', 'spoken'] as const) {
        const value = max(a[name], b[name])
        if (value !== undefined) joined[name] = value
      }
      return joined
    }),
    checkpoints: union(mine.checkpoints, theirs.checkpoints, (c) => c.id, (a, b) => ({
      id: a.id,
      lanterns: Math.max(a.lanterns, b.lanterns),
      passedAt: Math.min(a.passedAt, b.passedAt),
    })),
    spoken: byTime(union(mine.spoken, theirs.spoken, (s) => `${s.lessonId} ${s.at}`)),
    rounds: byTime(union(mine.rounds, theirs.rounds, (r) => `${r.kind} ${r.at}`)),
    ticks: union(mine.ticks, theirs.ticks, (t) => t.id),
  }
}
