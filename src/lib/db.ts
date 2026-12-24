import { openDB, type DBSchema, type IDBPTransaction } from 'idb'
import { mergeBackups, type Backup } from './backup'
import { dayKey, GOAL_SECONDS, questsOf, ROUNDS, STEPS, type DayLog, type Game, type RoundKind } from './game'

/**
 * Progress, saved on the phone. If you change a shape here, raise VERSION and add an upgrade step.
 * Never delete old data.
 */
const VERSION = 3

export type LessonProgress = {
  lessonId: string
  /** The card the learner was on, starting at 0. */
  card: number
  completedAt: number | null
  updatedAt: number
  /** Best result, 1 to 3. Missing for lessons finished before stars existed: count those as 1. */
  stars?: number
  /** First tries in the walk that is going on now. So leaving and coming back does not give a second first try. */
  tries?: Record<string, boolean>
}

/** One row per finished exercise. Reviews are worked out from these. */
export type Answer = {
  id?: number
  exerciseId: string
  lessonId: string
  /** Was the very first try right? */
  firstTry: boolean
  at: number
}

/** One row per reward. The key makes sure it is paid only once. */
type Reward = { key: string; steps: number; at: number }
type Day = DayLog & { day: string }
type Checkpoint = { id: string; lanterns: number; passedAt: number }
/** One interview answer, said aloud. `said` counts the ticked points, 0 to 3. */
type Spoken = { id?: number; lessonId: string; said: number; at: number }
type Round = { id?: number; kind: RoundKind; said: number; of: number; at: number }
type Tick = { id: string; at: number }

interface PyPathDB extends DBSchema {
  lessons: { key: string; value: LessonProgress }
  answers: { key: number; value: Answer; indexes: { byExercise: string } }
  rewards: { key: string; value: Reward }
  days: { key: string; value: Day }
  checkpoints: { key: string; value: Checkpoint }
  spoken: { key: number; value: Spoken }
  rounds: { key: number; value: Round }
  ticks: { key: string; value: Tick }
}

const db = openDB<PyPathDB>('pypath', VERSION, {
  async upgrade(database, oldVersion, _newVersion, tx) {
    if (oldVersion < 1) {
      database.createObjectStore('lessons', { keyPath: 'lessonId' })
      const answers = database.createObjectStore('answers', { keyPath: 'id', autoIncrement: true })
      answers.createIndex('byExercise', 'exerciseId')
    }
    if (oldVersion < 2) {
      const rewards = database.createObjectStore('rewards', { keyPath: 'key' })
      const days = database.createObjectStore('days', { keyPath: 'day' })
      database.createObjectStore('checkpoints', { keyPath: 'id' })
      // Lessons finished before the game existed still count.
      for (const { lessonId, completedAt } of await tx.objectStore('lessons').getAll()) {
        if (!completedAt) continue
        await rewards.put({ key: `lesson:${lessonId}`, steps: STEPS.lesson, at: completedAt })
        await days.put({ day: dayKey(new Date(completedAt)), seconds: 0, finished: true })
      }
    }
    if (oldVersion < 3) {
      database.createObjectStore('spoken', { keyPath: 'id', autoIncrement: true })
      database.createObjectStore('rounds', { keyPath: 'id', autoIncrement: true })
      database.createObjectStore('ticks', { keyPath: 'id' })
    }
  },
})

/** Ask Android not to clear this data when storage is low. */
export const keepDataSafe = () => navigator.storage?.persist?.().catch(() => false)

export async function loadGame(): Promise<Game> {
  const d = await db
  const [lessons, answers, rewards, days, checkpoints, spoken, rounds, ticks] = await Promise.all([
    d.getAll('lessons'),
    d.getAll('answers'),
    d.getAll('rewards'),
    d.getAll('days'),
    d.getAll('checkpoints'),
    d.getAll('spoken'),
    d.getAll('rounds'),
    d.getAll('ticks'),
  ])
  return {
    lessons: new Map(lessons.map((l) => [l.lessonId, l])),
    answers,
    steps: rewards.reduce((sum, r) => sum + r.steps, 0),
    days: new Map(days.map((day) => [day.day, day])),
    checkpoints: new Map(checkpoints.map((c) => [c.id, c.lanterns])),
    spoken,
    rounds,
    ticks: new Set(ticks.map((t) => t.id)),
  }
}

type StoreName = 'lessons' | 'answers' | 'rewards' | 'days' | 'checkpoints' | 'spoken' | 'rounds' | 'ticks'
type Tx = IDBPTransaction<PyPathDB, StoreName[], 'readwrite'>
const ALL: StoreName[] = ['lessons', 'answers', 'rewards', 'days', 'checkpoints', 'spoken', 'rounds', 'ticks']

/** Pays a reward if it was not paid before. Returns the steps that were added. */
async function pay(tx: Tx, key: string, steps: number) {
  const store = tx.objectStore('rewards')
  if (await store.get(key)) return 0
  await store.put({ key, steps, at: Date.now() })
  return steps
}

async function markToday(tx: Tx, change: (day: Day) => Day) {
  const store = tx.objectStore('days')
  const day = dayKey()
  const next = change((await store.get(day)) ?? { day, seconds: 0, finished: false })
  await store.put(next)
  return next
}

/** Adds to today's counters, then pays for every quest that is now done. Returns the steps it earned. */
async function count(tx: Tx, add: Partial<Record<'lessons' | 'right' | 'reviews' | 'spoken', number>>, finished = false) {
  const today = await markToday(tx, (day) => {
    const next = { ...day, finished: day.finished || finished }
    for (const name of ['lessons', 'right', 'reviews', 'spoken'] as const) if (add[name]) next[name] = (day[name] ?? 0) + add[name]
    return next
  })
  const quests = questsOf(today.day, { days: new Map([[today.day, today]]), answers: await tx.objectStore('answers').getAll() })
  let earned = 0
  for (const quest of quests) if (quest.done) earned += await pay(tx, `quest:${today.day}:${quest.id}`, STEPS.quest)
  if (quests.every((q) => q.done)) earned += await pay(tx, `quest:${today.day}:all`, STEPS.allQuests)
  return earned
}

export async function saveCard(lessonId: string, card: number) {
  const tx = (await db).transaction('lessons', 'readwrite')
  const old = await tx.store.get(lessonId)
  await tx.store.put({ completedAt: null, ...old, lessonId, card, updatedAt: Date.now() })
  await tx.done
}

export async function completeLesson(lessonId: string, stars: number) {
  const now = Date.now()
  const tx = (await db).transaction(ALL, 'readwrite')
  const old = await tx.objectStore('lessons').get(lessonId)
  // Start from the first card next time, with fresh first tries. Keep the best stars.
  await tx.objectStore('lessons').put({
    lessonId,
    card: 0,
    completedAt: old?.completedAt ?? now,
    updatedAt: now,
    stars: Math.max(stars, old?.stars ?? 1),
  })
  await pay(tx, `lesson:${lessonId}`, STEPS.lesson)
  await count(tx, { lessons: 1 }, true)
  await tx.done
}

/** Saves one try. `first` means: the first try in this walk. Returns the steps it earned. */
export async function saveTry(at: { lessonId: string; exerciseId: string }, right: boolean, first: boolean, inLesson: boolean) {
  const tx = (await db).transaction(ALL, 'readwrite')
  if (first) {
    await tx.objectStore('answers').add({ ...at, firstTry: right, at: Date.now() })
    const lesson = inLesson && (await tx.objectStore('lessons').get(at.lessonId))
    if (lesson) await tx.objectStore('lessons').put({ ...lesson, tries: { ...lesson.tries, [at.exerciseId]: right } })
  }
  let earned = 0
  if (right) {
    earned += await pay(tx, `solved:${at.exerciseId}`, STEPS.solved)
    if (first) {
      earned += await pay(tx, `first-try:${at.exerciseId}`, STEPS.firstTry)
      earned += await count(tx, { right: 1 })
    }
  }
  await tx.done
  return earned
}

export async function passCheckpoint(id: string, lanterns: number, allLit: boolean) {
  const tx = (await db).transaction(ALL, 'readwrite')
  const store = tx.objectStore('checkpoints')
  const old = await store.get(id)
  await store.put({ id, lanterns: Math.max(lanterns, old?.lanterns ?? 0), passedAt: old?.passedAt ?? Date.now() })
  await pay(tx, `checkpoint:${id}`, STEPS.checkpoint)
  if (allLit) await pay(tx, `all-lanterns:${id}`, STEPS.allLanterns)
  await count(tx, {}, true)
  await tx.done
}

/** Saves the first try of a review. `stage` is the stage it was on. Returns the steps it earned. */
export async function saveReview(at: { lessonId: string; exerciseId: string; stage: number }, right: boolean) {
  const { lessonId, exerciseId, stage } = at
  const tx = (await db).transaction(ALL, 'readwrite')
  await tx.objectStore('answers').add({ lessonId, exerciseId, firstTry: right, at: Date.now() })
  let earned = right ? await pay(tx, `review:${exerciseId}:${stage}`, STEPS.review) : 0
  earned += await count(tx, { reviews: 1, ...(right ? { right: 1 } : {}) })
  await tx.done
  return earned
}

/** Saves one interview answer that was said aloud. Returns the steps it earned. */
export async function saveSpoken(lessonId: string, said: number) {
  const tx = (await db).transaction(ALL, 'readwrite')
  await tx.objectStore('spoken').add({ lessonId, said, at: Date.now() })
  const earned = (await pay(tx, `spoken:${lessonId}`, STEPS.spoken)) + (await count(tx, { spoken: 1 }))
  await tx.done
  return earned
}

export async function finishRound(kind: RoundKind, said: number, of: number) {
  const tx = (await db).transaction(ALL, 'readwrite')
  await tx.objectStore('rounds').add({ kind, said, of, at: Date.now() })
  await pay(tx, `round:${kind}`, ROUNDS[kind].steps)
  await count(tx, {}, true)
  await tx.done
}

/** Ticks a project step, or takes the tick away. The steps stay: they are paid only once. */
export async function setTick(id: string, on: boolean) {
  const tx = (await db).transaction(ALL, 'readwrite')
  if (on) {
    await tx.objectStore('ticks').put({ id, at: Date.now() })
    await pay(tx, `project:${id}`, STEPS.projectStep)
    await markToday(tx, (day) => ({ ...day, finished: true }))
  } else await tx.objectStore('ticks').delete(id)
  await tx.done
}

const withoutId = <T extends { id?: number }>({ id: _id, ...row }: T) => row

/** All progress, for a backup file. */
export const readAll = async () => readFrom((await db).transaction(ALL, 'readwrite'))

async function readFrom(tx: Tx): Promise<Backup> {
  return {
    app: 'pypath',
    version: 3,
    savedAt: Date.now(),
    lessons: await tx.objectStore('lessons').getAll(),
    answers: (await tx.objectStore('answers').getAll()).map(withoutId),
    rewards: await tx.objectStore('rewards').getAll(),
    days: await tx.objectStore('days').getAll(),
    checkpoints: await tx.objectStore('checkpoints').getAll(),
    spoken: (await tx.objectStore('spoken').getAll()).map(withoutId),
    rounds: (await tx.objectStore('rounds').getAll()).map(withoutId),
    ticks: await tx.objectStore('ticks').getAll(),
  }
}

/** Joins a backup with the progress on this phone, in one step: all of it, or nothing. */
export async function loadBackup(theirs: Backup) {
  const tx = (await db).transaction(ALL, 'readwrite')
  const all = mergeBackups(await readFrom(tx), theirs)
  // These three have no key of their own, so they are written again in the right order.
  for (const name of ['answers', 'spoken', 'rounds'] as const) await tx.objectStore(name).clear()
  for (const row of all.answers) await tx.objectStore('answers').add(row)
  for (const row of all.spoken) await tx.objectStore('spoken').add(row)
  for (const row of all.rounds) await tx.objectStore('rounds').add(row)
  for (const row of all.lessons) await tx.objectStore('lessons').put(row)
  for (const row of all.rewards) await tx.objectStore('rewards').put(row)
  for (const row of all.days) await tx.objectStore('days').put(row)
  for (const row of all.checkpoints) await tx.objectStore('checkpoints').put(row)
  for (const row of all.ticks) await tx.objectStore('ticks').put(row)
  await tx.done
}

export async function addLearningTime(seconds: number) {
  const tx = (await db).transaction(ALL, 'readwrite')
  const today = await markToday(tx, (day) => ({ ...day, seconds: day.seconds + seconds }))
  if (today.seconds >= GOAL_SECONDS) await pay(tx, `goal:${today.day}`, STEPS.dailyGoal)
  await tx.done
}
