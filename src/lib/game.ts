import type { Module } from '../content/paths'
import type { Project } from '../content/projects.ts'
import type { Exercise, Lesson } from '../content/schema'

/**
 * The rules of the game. No storage here, so tests can check every rule.
 * Steps are the points. Each reward has a key and is paid only once, so repeating easy things does not pay.
 */
export const STEPS = {
  lesson: 20,
  solved: 5,
  firstTry: 5,
  checkpoint: 40,
  allLanterns: 20,
  dailyGoal: 10,
  /** A question remembered on a later day. Paid once for each of its four reviews. */
  review: 5,
  /** The first time an interview answer is said aloud. */
  spoken: 5,
  quest: 10,
  allQuests: 15,
  /** One step of a laptop project. */
  projectStep: 15,
}
export const GOAL_SECONDS = 10 * 60
export const LANTERNS = 3
export const QUESTIONS = 5

const RANKS = [
  { name: 'Newcomer', from: 0 },
  { name: 'Walker', from: 100 },
  { name: 'Hiker', from: 250 },
  { name: 'Pathfinder', from: 500 },
  { name: 'Climber', from: 900 },
  { name: 'Trail guide', from: 1500 },
  { name: 'Mountaineer', from: 2500 },
  { name: 'Summit keeper', from: 4000 },
  { name: 'Star reader', from: 6000 },
]

export function rankOf(steps: number) {
  const at = RANKS.findLastIndex((rank) => steps >= rank.from)
  const rank = RANKS[at]!
  const next = RANKS[at + 1]
  return { name: rank.name, next, part: next ? (steps - rank.from) / (next.from - rank.from) : 1 }
}

/** Finishing gives one star. Two or three right on the first try give two or three. */
export const starsFor = (rightFirstTry: number) => Math.min(3, Math.max(1, rightFirstTry))

/** The date on the learner's own clock, like 2026-03-09. */
export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function shiftDay(day: string, by: number) {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y!, m! - 1, d! + by))
}

/** `days` are the days with a finished lesson or checkpoint. Today may still be empty: the streak waits until midnight. */
export function streakOf(days: Iterable<string>, today: string) {
  const set = new Set(days)
  const lengthEndingAt = (day: string) => {
    let length = 0
    while (set.has(shiftDay(day, -length))) length++
    return length
  }
  const current = lengthEndingAt(set.has(today) ? today : shiftDay(today, -1))
  return { current, best: Math.max(0, ...[...set].map(lengthEndingAt)) }
}

export type Game = {
  lessons: Map<string, { card: number; completedAt: number | null; updatedAt: number; stars?: number; tries?: Record<string, boolean> }>
  /** Lanterns left in the best run, for each checkpoint that was passed. */
  checkpoints: Map<string, number>
  days: Map<string, DayLog>
  /** Oldest first. */
  answers: { exerciseId: string; lessonId: string; firstTry: boolean; at: number }[]
  /** Interview answers said aloud, oldest first. `said` is how many of the 3 points the learner ticked. */
  spoken: { lessonId: string; said: number; at: number }[]
  /** Finished mock interviews, oldest first. */
  rounds: { kind: RoundKind; said: number; of: number; at: number }[]
  /** Finished project steps, like `rag/index-files`. */
  ticks: Set<string>
  steps: number
}

/** The counters are missing on days before version 3. */
export type DayLog = { seconds: number; finished: boolean; lessons?: number; right?: number; reviews?: number; spoken?: number }

export const emptyGame = (): Game => ({
  lessons: new Map(),
  checkpoints: new Map(),
  days: new Map(),
  answers: [],
  spoken: [],
  rounds: [],
  ticks: new Set(),
  steps: 0,
})

/** How many first tries were right, one after another, until now. */
export const inARow = (answers: Pick<Game['answers'][number], 'firstTry'>[]) => answers.length - 1 - answers.findLastIndex((a) => !a.firstTry)

const finishedDays = (game: Game) => [...game.days].filter(([, d]) => d.finished).map(([day]) => day)
export const streakNow = (game: Game, today = dayKey()) => streakOf(finishedDays(game), today)

function longestRun(answers: Game['answers']) {
  let [run, best] = [0, 0]
  for (const { firstTry } of answers) best = Math.max(best, (run = firstTry ? run + 1 : 0))
  return best
}

function cameBack(answers: Game['answers']) {
  const missed = new Set<string>()
  return answers.some(({ exerciseId, firstTry }) => (firstTry ? missed.has(exerciseId) : (missed.add(exerciseId), false)))
}

export type Badge = { id: string; name: string; how: string; earned: boolean }

/** A project counts as built when every step is ticked. */
const builtOne = (ticks: Set<string>, projects: Project[]) => projects.some((p) => p.steps.every((s) => ticks.has(`${p.id}/${s.id}`)))

export function badgesOf(game: Game, modules: Module[], projects: Project[], pathName: (path: string) => string): Badge[] {
  const passed = (kind: RoundKind) => game.rounds.some((r) => r.kind === kind)
  const { best } = streakOf(finishedDays(game), dayKey())
  const run = longestRun(game.answers)
  const lessons = [...game.lessons.values()].filter((l) => l.completedAt)
  return [
    { id: 'first', name: 'First steps', how: 'Finish one lesson.', earned: lessons.length > 0 },
    { id: 'clean', name: 'Clean walk', how: 'Get 3 stars in a lesson.', earned: lessons.some((l) => l.stars === 3) },
    { id: 'comeback', name: 'Comeback', how: 'Miss a question. Later, get it right on the first try.', earned: cameBack(game.answers) },
    { id: 'run-6', name: 'On a roll', how: 'Get 6 first tries right in a row.', earned: run >= 6 },
    { id: 'run-15', name: 'Sure-footed', how: 'Get 15 first tries right in a row.', earned: run >= 15 },
    { id: 'days-3', name: 'Three days', how: 'Finish something 3 days in a row.', earned: best >= 3 },
    { id: 'days-7', name: 'One full week', how: 'Finish something 7 days in a row.', earned: best >= 7 },
    { id: 'lanterns', name: 'All lanterns lit', how: 'Pass a checkpoint without a mistake.', earned: [...game.checkpoints.values()].includes(LANTERNS) },
    { id: 'memory', name: 'It stuck', how: 'Remember one question in all 4 reviews.', earned: reviewsOf(game.answers).learned > 0 },
    { id: 'quests', name: 'Full day', how: 'Finish all 3 quests in one day.', earned: [...game.days].some(([day]) => questsOf(day, game).every((q) => q.done)) },
    { id: 'round-phone', name: 'First call', how: 'Finish a phone screen.', earned: passed('phone') },
    { id: 'round-technical', name: 'Whiteboard', how: 'Finish a technical round.', earned: passed('technical') },
    { id: 'round-final', name: 'Final round', how: 'Finish a final round.', earned: passed('final') },
    { id: 'builder', name: 'Builder', how: 'Tick every step of one project.', earned: builtOne(game.ticks, projects) },
    ...modules.map((m) => ({
      id: m.id,
      name: `${pathName(m.path)}: ${m.name}`,
      how: 'Pass this checkpoint.',
      earned: game.checkpoints.has(m.id),
    })),
  ]
}

export type Goal =
  | { kind: 'lesson'; lessonId: string; why: 'continue' | 'start' | 'stars' | 'again' }
  | { kind: 'checkpoint'; moduleId: string }

/** What the big button does: go on, start the next lesson, take a checkpoint, or collect missing stars. */
export function nextGoal(modules: Module[], game: Game): Goal {
  const lessons = modules.flatMap((m) => m.lessons)
  const saved = (id: string) => game.lessons.get(id)
  const open = lessons
    .filter((l) => (saved(l.id)?.card ?? 0) > 0 && !saved(l.id)?.completedAt)
    .sort((a, b) => saved(b.id)!.updatedAt - saved(a.id)!.updatedAt)[0]
  if (open) return { kind: 'lesson', lessonId: open.id, why: 'continue' }
  for (const m of modules) {
    const todo = m.lessons.find((l) => !saved(l.id)?.completedAt)
    if (todo) return { kind: 'lesson', lessonId: todo.id, why: 'start' }
    if (!game.checkpoints.has(m.id)) return { kind: 'checkpoint', moduleId: m.id }
  }
  const starry = lessons.find((l) => (saved(l.id)?.stars ?? 1) < 3)
  return { kind: 'lesson', lessonId: (starry ?? lessons[0]!).id, why: starry ? 'stars' : 'again' }
}

function shuffle<T>(items: T[], random: () => number) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}

/** Five questions. Every lesson gives one before any lesson gives two. */
export function pickQuestions(module: Module, random = Math.random): { lessonId: string; exercise: Exercise }[] {
  const perLesson = shuffle(module.lessons, random).map((l) =>
    shuffle<Exercise>(l.exercises, random).map((exercise) => ({ lessonId: l.id, exercise })),
  )
  const rounds = [0, 1, 2].flatMap((round) => perLesson.flatMap((list) => list.slice(round, round + 1)))
  return shuffle(rounds.slice(0, QUESTIONS), random)
}

/* ---------- Reviews: a missed question comes back after 1, 3, 7 and 14 days ---------- */

export const REVIEW_GAPS = [1, 3, 7, 14]
export const REVIEW_MAX = 10

export type Review = { exerciseId: string; lessonId: string; stage: number; due: string }

/**
 * Worked out from the answers alone, so there is nothing extra to save.
 * A wrong first try starts at stage 0. Right on or after the due day moves one stage up. Wrong starts again.
 */
export function reviewsOf(answers: Game['answers'], today = dayKey()) {
  const open = new Map<string, Review>()
  let learned = 0
  for (const { exerciseId, lessonId, firstTry, at } of answers) {
    const day = dayKey(new Date(at))
    const old = open.get(exerciseId)
    if (!firstTry) open.set(exerciseId, { exerciseId, lessonId, stage: 0, due: shiftDay(day, REVIEW_GAPS[0]!) })
    else if (old && day >= old.due) {
      const gap = REVIEW_GAPS[old.stage + 1]
      if (gap) open.set(exerciseId, { ...old, stage: old.stage + 1, due: shiftDay(day, gap) })
      else {
        open.delete(exerciseId)
        learned++
      }
    }
  }
  const all = [...open.values()].sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
  const due = all.filter((r) => r.due <= today)
  return { due, waiting: all.length - due.length, next: all.find((r) => r.due > today)?.due, learned }
}

/* ---------- Quests: three small jobs each day ---------- */

export type Quest = { id: string; text: string; kind: 'lesson' | 'practice' | 'review' | 'spoken'; have: number; need: number; done: boolean }

const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00Z`) / 86_400_000)

/** The same three quests all day. One is always about speaking, because that is what an interview is. */
export function questsOf(day: string, game: Pick<Game, 'days' | 'answers'>): Quest[] {
  const log = game.days.get(day)
  const n = dayNumber(day)
  // Only answers from before this day, so a quest does not change while you work on it.
  const dueAtDawn = reviewsOf(game.answers.filter((a) => dayKey(new Date(a.at)) < day), day).due.length
  const quest = (id: string, kind: Quest['kind'], text: string, have = 0, need: number) => ({ id, kind, text, need, have: Math.min(have, need), done: have >= need })
  const right = n % 3 === 0 ? 8 : 5
  const speak = n % 2 === 0 ? 3 : 2
  return [
    quest('lesson', 'lesson', 'Finish a lesson', log?.lessons, 1),
    dueAtDawn >= 3
      ? quest('review', 'review', 'Review 3 old questions', log?.reviews, 3)
      : quest(`right-${right}`, 'practice', `Get ${right} first tries right`, log?.right, right),
    quest(`spoken-${speak}`, 'spoken', `Say ${speak} interview answers aloud`, log?.spoken, speak),
  ]
}

/* ---------- Mock interviews ---------- */

export type RoundKind = 'phone' | 'technical' | 'final'
export const ROUNDS: Record<RoundKind, { name: string; about: string; questions: number; followUps: boolean; steps: number }> = {
  phone: { name: 'Phone screen', about: '3 questions about things you have learned', questions: 3, followUps: false, steps: 20 },
  technical: { name: 'Technical round', about: '5 questions, each with a follow-up', questions: 5, followUps: true, steps: 30 },
  final: { name: 'Final round', about: '8 AI questions, each with a follow-up', questions: 8, followUps: true, steps: 50 },
}
const AI_PATHS = new Set<string>(['ai-basics', 'llms', 'rag', 'agents'])
export const isAi = (path: string) => AI_PATHS.has(path)

/** Finished lessons first. Inside them, the ones said worst or never. The final round asks only about AI. */
export function pickRound(kind: RoundKind, lessons: Lesson[], game: Game, random = Math.random) {
  const pool = shuffle(kind === 'final' ? lessons.filter((l) => isAi(l.path)) : lessons, random)
  const last = new Map(game.spoken.map((s) => [s.lessonId, s.said]))
  const order = (l: Lesson) => (game.lessons.get(l.id)?.completedAt ? 0 : 10) + (last.get(l.id) ?? -1)
  return pool
    .sort((a, b) => order(a) - order(b))
    .slice(0, ROUNDS[kind].questions)
    .map((lesson) => ({ lesson, followUp: ROUNDS[kind].followUps ? lesson.interview.followUps[random() < 0.5 ? 0 : 1] : undefined }))
}

/* ---------- Skills: how far each module is ---------- */

export type Skill = { module: Module; score: number; level: 'Not started' | 'Learning' | 'Can use it' | 'Can explain it'; next: string }

/** Lessons 40%, stars 15%, checkpoint 20%, interview answers 25%. It measures practice in this app, nothing more. */
export function skillOf(module: Module, game: Game): Skill {
  const n = module.lessons.length
  const done = module.lessons.filter((l) => game.lessons.get(l.id)?.completedAt)
  const stars = done.reduce((sum, l) => sum + (game.lessons.get(l.id)!.stars ?? 1), 0)
  const last = new Map(game.spoken.map((s) => [s.lessonId, s.said]))
  const said = module.lessons.reduce((sum, l) => sum + (last.get(l.id) ?? 0), 0)
  const passed = game.checkpoints.has(module.id)
  const score = (0.4 * done.length) / n + (0.15 * stars) / (n * 3) + (passed ? 0.2 : 0) + (0.25 * said) / (n * 3)
  const speaks = said / (n * 3) >= 0.75
  const level = score === 0 ? 'Not started' : done.length < n || !passed ? 'Learning' : speaks ? 'Can explain it' : 'Can use it'
  const left = n - done.length
  const next = left ? `${left} ${left === 1 ? 'lesson' : 'lessons'} to go` : !passed ? 'Next: the checkpoint' : !speaks ? 'Next: say the answers aloud' : 'Ready to talk about it'
  return { module, score, level, next }
}
