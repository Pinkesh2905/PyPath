import { describe, expect, it } from 'vitest'
import { toModules } from '../src/content/paths.ts'
import { projects, projectSchema } from '../src/content/projects.ts'
import { mergeBackups, type Backup } from '../src/lib/backup.ts'
import { badgesOf, dayKey, emptyGame, inARow, isAi, nextGoal, pickQuestions, pickRound, questsOf, rankOf, REVIEW_GAPS, reviewsOf, ROUNDS, shiftDay, skillOf, starsFor, streakOf, type Game } from '../src/lib/game.ts'
import { lessonFiles } from './lessons.ts'

const modules = toModules(lessonFiles.map(({ data }) => data))
const django = modules.filter((m) => m.path === 'django')
const empty = emptyGame
const done = (stars = 3) => ({ card: 0, completedAt: 1, updatedAt: 1, stars })
const tries = (...list: [string, boolean][]) => list.map(([exerciseId, firstTry]) => ({ exerciseId, lessonId: 'l', firstTry, at: 0 }))

describe('days and streaks', () => {
  it('crosses months, years and leap days', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  it('keeps the streak until today is over', () => {
    expect(streakOf(['2026-05-01', '2026-05-02'], '2026-05-03')).toEqual({ current: 2, best: 2 })
    expect(streakOf(['2026-05-01', '2026-05-02', '2026-05-03'], '2026-05-03')).toEqual({ current: 3, best: 3 })
  })
  it('starts again after a missed day, but remembers the best', () =>
    expect(streakOf(['2026-05-01', '2026-05-02', '2026-05-04'], '2026-05-04')).toEqual({ current: 1, best: 2 }))
  it('works on day one', () => expect(streakOf([], '2026-05-04')).toEqual({ current: 0, best: 0 }))
})

it('ranks go up at the right step', () => {
  expect(rankOf(0)).toMatchObject({ name: 'Newcomer', part: 0 })
  expect(rankOf(99).name).toBe('Newcomer')
  expect(rankOf(100)).toMatchObject({ name: 'Walker', part: 0 })
  expect(rankOf(175).part).toBe(0.5)
  expect(rankOf(99999)).toMatchObject({ name: 'Star reader', next: undefined, part: 1 })
})

it('stars: finishing gives one, three right give three', () => expect([0, 1, 2, 3].map(starsFor)).toEqual([1, 1, 2, 3]))

it('counts right answers in a row', () => {
  expect(inARow([])).toBe(0)
  expect(inARow(tries(['a', true], ['b', false], ['c', true], ['d', true]))).toBe(2)
  expect(inARow(tries(['a', true], ['b', false]))).toBe(0)
})

describe('badges', () => {
  const earned = (game: Game) => badgesOf(game, modules, projects, (p) => p).filter((b) => b.earned).map((b) => b.id)
  it('a new learner has none', () => expect(earned(empty())).toEqual([]))
  it('comeback needs a miss first, then a right first try', () => {
    expect(earned({ ...empty(), answers: tries(['a', true], ['a', false]) })).not.toContain('comeback')
    expect(earned({ ...empty(), answers: tries(['a', false], ['b', true], ['a', true]) })).toContain('comeback')
  })
  it('ids are unique', () => {
    const ids = badgesOf(empty(), modules, projects, (p) => p).map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('the big button', () => {
  const ids = django[0]!.lessons.map((l) => l.id)
  it('starts, continues, then offers the checkpoint, then missing stars', () => {
    const game = empty()
    expect(nextGoal(django, game)).toEqual({ kind: 'lesson', lessonId: ids[0], why: 'start' })
    game.lessons.set(ids[1]!, { card: 3, completedAt: null, updatedAt: 1 })
    expect(nextGoal(django, game)).toEqual({ kind: 'lesson', lessonId: ids[1], why: 'continue' })
    game.lessons.set(ids[2]!, { card: 1, completedAt: null, updatedAt: 9 })
    expect(nextGoal(django, game), 'the lesson you touched last').toEqual({ kind: 'lesson', lessonId: ids[2], why: 'continue' })
    ids.forEach((id, i) => game.lessons.set(id, done(i === 2 ? 1 : 3)))
    expect(nextGoal(django, game)).toEqual({ kind: 'checkpoint', moduleId: django[0]!.id })
    game.checkpoints.set(django[0]!.id, 2)
    expect(nextGoal(django, game)).toEqual({ kind: 'lesson', lessonId: ids[2], why: 'stars' })
    game.lessons.set(ids[2]!, done())
    expect(nextGoal(django, game)).toEqual({ kind: 'lesson', lessonId: ids[0], why: 'again' })
  })
})

it.each(modules)('checkpoint $id: 5 different questions, from as many lessons as possible', (module) => {
  for (let run = 0; run < 50; run++) {
    const picked = pickQuestions(module)
    expect(new Set(picked.map((q) => q.exercise.id)).size).toBe(5)
    expect(new Set(picked.map((q) => q.lessonId)).size).toBe(Math.min(5, module.lessons.length))
  }
})

/** An answer at noon on a day. */
const on = (day: string, firstTry: boolean, exerciseId = 'a') => ({ exerciseId, lessonId: 'l', firstTry, at: new Date(`${day}T12:00`).getTime() })

describe('reviews', () => {
  it('a right first try never comes back', () => expect(reviewsOf([on('2026-05-01', true)], '2026-06-01')).toMatchObject({ due: [], waiting: 0 }))
  it('a miss comes back after 1, 3, 7 and 14 days, then it is learned', () => {
    let day = '2026-05-01'
    const answers = [on(day, false)]
    REVIEW_GAPS.forEach((gap, stage) => {
      expect(reviewsOf(answers, shiftDay(day, gap - 1)).due, `stage ${stage}, one day early`).toEqual([])
      day = shiftDay(day, gap)
      expect(reviewsOf(answers, day).due).toEqual([{ exerciseId: 'a', lessonId: 'l', stage, due: day }])
      answers.push(on(day, true))
    })
    expect(reviewsOf(answers, '2027-01-01')).toMatchObject({ due: [], waiting: 0, learned: 1 })
  })
  it('right too early changes nothing, wrong starts again', () => {
    const miss = on('2026-05-01', false)
    expect(reviewsOf([miss, on('2026-05-01', true)], '2026-05-02').due[0]).toMatchObject({ stage: 0 })
    expect(reviewsOf([miss, on('2026-05-02', true), on('2026-05-05', false)], '2026-05-06').due[0]).toMatchObject({ stage: 0, due: '2026-05-06' })
  })
  it('a late review still counts', () => expect(reviewsOf([on('2026-05-01', false), on('2026-05-20', true)], '2026-05-20').next).toBe('2026-05-23'))
})

describe('quests', () => {
  it('are three, with one about speaking, and do not change during the day', () => {
    for (let i = 0; i < 30; i++) {
      const day = shiftDay('2026-05-01', i)
      const misses = ['a', 'b', 'c'].map((id) => on(shiftDay(day, -2), false, id))
      const before = questsOf(day, { days: new Map(), answers: misses })
      const later = questsOf(day, { days: new Map(), answers: [...misses, on(day, true, 'a'), on(day, false, 'z')] })
      expect(before.map((q) => q.id)).toEqual(later.map((q) => q.id))
      expect(before).toHaveLength(3)
      expect(before.map((q) => q.kind)).toEqual(['lesson', 'review', 'spoken'])
      expect(questsOf(day, empty()).map((q) => q.kind)).toEqual(['lesson', 'practice', 'spoken'])
    }
  })
  it('are done when the counters reach the number', () => {
    const days = new Map([['2026-05-01', { seconds: 0, finished: true, lessons: 1, right: 20, spoken: 20 }]])
    expect(questsOf('2026-05-01', { days, answers: [] }).every((q) => q.done)).toBe(true)
  })
})

describe('mock interviews', () => {
  const lessons = modules.flatMap((m) => m.lessons)
  it.each(['phone', 'technical', 'final'] as const)('%s asks different questions', (kind) => {
    const picked = pickRound(kind, lessons, empty())
    expect(new Set(picked.map((q) => q.lesson.id)).size).toBe(ROUNDS[kind].questions)
    expect(picked.every((q) => Boolean(q.followUp) === ROUNDS[kind].followUps)).toBe(true)
    if (kind === 'final') expect(picked.every((q) => isAi(q.lesson.path))).toBe(true)
  })
  it('asks about finished lessons first, and the weak ones before the strong ones', () => {
    const game = empty()
    const [a, b, c, d] = lessons.map((l) => l.id) as [string, string, string, string]
    for (const id of [a, b, c, d]) game.lessons.set(id, done())
    game.spoken.push({ lessonId: a, said: 3, at: 1 }, { lessonId: b, said: 1, at: 1 })
    expect(pickRound('phone', lessons, game).map((q) => q.lesson.id).sort()).toEqual([b, c, d].sort())
  })
})

it('skills go from nothing to "Can explain it"', () => {
  const module = modules[0]!
  const game = empty()
  expect(skillOf(module, game)).toMatchObject({ score: 0, level: 'Not started' })
  module.lessons.forEach((l) => game.lessons.set(l.id, done()))
  expect(skillOf(module, game)).toMatchObject({ level: 'Learning', next: 'Next: the checkpoint' })
  game.checkpoints.set(module.id, 3)
  expect(skillOf(module, game).level).toBe('Can use it')
  module.lessons.forEach((l) => game.spoken.push({ lessonId: l.id, said: 3, at: 1 }))
  expect(skillOf(module, game).level).toBe('Can explain it')
  expect(skillOf(module, game).score).toBeCloseTo(1)
})

it.each(projects)('project $id follows the schema', (project) => {
  expect(projectSchema.safeParse(project).error?.message ?? '').toBe('')
  expect(new Set(project.steps.map((s) => s.id)).size).toBe(project.steps.length)
})

describe('backup', () => {
  const file = (part: Partial<Backup>): Backup => ({ app: 'pypath', version: 3, savedAt: 0, lessons: [], answers: [], rewards: [], days: [], checkpoints: [], spoken: [], rounds: [], ticks: [], ...part })
  it('never makes a result worse, whichever side is loaded', () => {
    const old = file({
      lessons: [{ lessonId: 'x', card: 0, completedAt: 5, updatedAt: 5, stars: 3 }],
      checkpoints: [{ id: 'c', lanterns: 3, passedAt: 5 }],
      days: [{ day: '2026-05-01', seconds: 600, finished: true, right: 4 }],
      rewards: [{ key: 'lesson:x', steps: 20, at: 5 }],
      answers: [on('2026-05-01', true)],
    })
    const fresh = file({
      lessons: [{ lessonId: 'x', card: 4, completedAt: null, updatedAt: 9 }],
      checkpoints: [{ id: 'c', lanterns: 1, passedAt: 9 }],
      days: [{ day: '2026-05-01', seconds: 30, finished: false }],
      rewards: [{ key: 'lesson:x', steps: 20, at: 9 }, { key: 'lesson:y', steps: 20, at: 9 }],
      answers: [on('2026-05-01', true), on('2026-05-02', false)],
    })
    for (const all of [mergeBackups(old, fresh), mergeBackups(fresh, old)]) {
      expect(all.lessons).toEqual([{ lessonId: 'x', card: 4, completedAt: 5, updatedAt: 9, stars: 3 }])
      expect(all.checkpoints).toEqual([{ id: 'c', lanterns: 3, passedAt: 5 }])
      expect(all.days).toEqual([{ day: '2026-05-01', seconds: 600, finished: true, right: 4 }])
      expect(all.rewards.map((r) => r.key).sort()).toEqual(['lesson:x', 'lesson:y'])
      expect(all.answers).toHaveLength(2)
    }
  })
  it('loading the same file twice changes nothing', () => {
    const one = file({ answers: [on('2026-05-01', false)], spoken: [{ lessonId: 'x', said: 2, at: 3 }], ticks: [{ id: 'p/a', at: 1 }] })
    expect(mergeBackups(one, one)).toEqual(one)
  })
})
