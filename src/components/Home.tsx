import { motion } from 'motion/react'
import { useEffect, useMemo, useRef } from 'react'
import { PATHS, type Module } from '../content/paths'
import type { Lesson } from '../content/schema'
import { cardsOf } from '../lib/cards'
import { nextGoal, rankOf, type Badge, type Game, type Goal } from '../lib/game'
import { useGlide } from '../lib/motion'
import { goalText, plural } from '../lib/words'
import { Check, Flag, Lantern, Star } from './icons'
import { Pip } from './Pip'
import { Ridge } from './Ridge'

type Row = { height: number } & (
  | { kind: 'sign'; module: Module }
  | { kind: 'lesson'; lesson: Lesson; place: number }
  | { kind: 'checkpoint'; module: Module }
)

const trailX = (i: number) => 50 + 24 * Math.sin(i * 1.7)

/** The path as a trail you climb: start at the bottom, checkpoint at the top. */
function TrailMap({ modules, game, goal, onOpen }: { modules: Module[]; game: Game; goal: Goal; onOpen: (goal: Goal) => void }) {
  const rows: Row[] = modules.flatMap((module) => [
    { kind: 'sign', module, height: 56 } as const,
    ...module.lessons.map((lesson, i) => ({ kind: 'lesson', lesson, place: i + 1, height: 104 }) as const),
    { kind: 'checkpoint', module, height: 120 } as const,
  ])
  // Open the map at the next stop.
  const here = useRef<HTMLLIElement>(null)
  useEffect(() => void here.current?.scrollIntoView({ block: 'center' }), [])
  const total = rows.reduce((sum, row) => sum + row.height, 0)
  let below = 0
  const points = rows.map((row, i) => {
    const y = total - below - row.height / 2
    below += row.height
    return [trailX(i), y] as const
  })
  const draw = (upTo: number) =>
    points
      .slice(0, upTo + 1)
      .map(([x, y], i) => {
        if (i === 0) return `M${x} ${y}`
        const [px, py] = points[i - 1]!
        return `C${px} ${(py + y) / 2} ${x} ${(py + y) / 2} ${x} ${y}`
      })
      .join('')
  const isGoal = (row: Row) =>
    row.kind === 'lesson' ? goal.kind === 'lesson' && goal.lessonId === row.lesson.id : row.kind === 'checkpoint' && goal.kind === 'checkpoint' && goal.moduleId === row.module.id
  const isDone = (row: Row) =>
    row.kind === 'sign' || (row.kind === 'lesson' ? Boolean(game.lessons.get(row.lesson.id)?.completedAt) : game.checkpoints.has(row.module.id))
  const firstOpen = rows.findIndex((row) => !isDone(row))
  const walked = firstOpen === -1 ? rows.length - 1 : firstOpen

  return (
    <ol className="relative flex flex-col-reverse">
      <svg width="100" height={total} className="absolute top-0 left-0" aria-hidden="true">
        <path d={draw(rows.length - 1)} fill="none" stroke="var(--color-line)" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 11" />
        <path d={draw(walked)} fill="none" stroke="var(--color-trail)" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 11" />
      </svg>
      {/* Lights run along the part that you walked. */}
      {walked > 0 && [0, 1, 2].map((i) => <span key={i} aria-hidden="true" className="runner" style={{ offsetPath: `path('${draw(walked)}')`, animationDuration: `${2 + walked * 0.7}s`, animationDelay: `${(-(2 + walked * 0.7) * i) / 3}s` }} />)}
      {rows.map((row, i) => {
        const x = trailX(i)
        if (row.kind === 'sign')
          return (
            <li key={`sign-${row.module.id}`} style={{ height: row.height }} className="relative flex items-center pl-28 text-[16px] font-semibold text-soft">
              {row.module.name}
              <Pines seed={i + row.module.name.length} />
            </li>
          )
        const now = isGoal(row)
        const done = isDone(row)
        if (row.kind === 'checkpoint') {
          const left = row.module.lessons.filter((l) => !game.lessons.get(l.id)?.completedAt).length
          const lanterns = game.checkpoints.get(row.module.id)
          return (
            <li key={row.module.id} ref={now ? here : undefined} style={{ height: row.height }}>
              <button
                onClick={() => onOpen({ kind: 'checkpoint', moduleId: row.module.id })}
                disabled={left > 0}
                className={`relative flex h-full w-full items-center rounded-well pl-28 text-left ${now ? 'pr-18' : 'pr-3'}`}
              >
                {now && <span className="absolute right-3 bottom-4"><Pip mood="wave" size={52} /></span>}
                {now && <Beacon left={x - 34} className="size-17 rounded-page" />}
                <span
                  style={{ left: x - 34 }}
                  className={`absolute grid size-17 place-items-center rounded-page ${done ? 'bg-trail text-trail-ink' : now ? 'border-[3px] border-trail bg-ground text-trail' : 'border-[3px] border-line bg-ground text-soft'}`}
                >
                  <Flag size={30} />
                </span>
                <span>
                  <span className={`block text-[19px] leading-tight font-bold ${left ? 'text-soft' : ''}`}>Checkpoint</span>
                  {lanterns !== undefined ? (
                    <span className="mt-1 flex gap-1" role="img" aria-label={`Passed with ${plural(lanterns, 'lantern')}`}>
                      {[1, 2, 3].map((n) => <Lantern key={n} lit={n <= lanterns} size={22} />)}
                    </span>
                  ) : (
                    <span className="mt-1 block text-[15px] leading-snug text-soft">
                      {left ? `Finish ${left === row.module.lessons.length ? 'the lessons' : `${left} more ${left === 1 ? 'lesson' : 'lessons'}`} to open it` : '5 questions, 3 lanterns'}
                    </span>
                  )}
                </span>
              </button>
            </li>
          )
        }
        const { lesson } = row
        const saved = game.lessons.get(lesson.id)
        const stars = done ? (saved?.stars ?? 1) : 0
        return (
          <li key={lesson.id} ref={now ? here : undefined} style={{ height: row.height }}>
            <button
              onClick={() => onOpen({ kind: 'lesson', lessonId: lesson.id, why: 'start' })}
              className={`relative flex h-full w-full items-center rounded-well pl-28 text-left ${now ? 'pr-18' : 'pr-3'}`}
            >
              {now && <span className="absolute right-3 bottom-2"><Pip mood="wave" size={52} /></span>}
              {now && <Beacon left={x - 28} className="size-14 rounded-pill" />}
              <span
                style={{ left: x - 28 }}
                className={`absolute grid size-14 place-items-center rounded-pill text-[20px] font-extrabold ${done ? 'bg-trail text-trail-ink' : now ? 'border-[3px] border-trail bg-ground text-trail' : 'border-[3px] border-line bg-ground text-soft'}`}
              >
                {done ? <Check size={28} /> : row.place}
              </span>
              <span>
                <span className="block text-[19px] leading-tight font-bold text-balance">{lesson.title}</span>
                {done ? (
                  <span className="mt-1 flex gap-0.5" role="img" aria-label={`Done, ${plural(stars, 'star')}`}>
                    {[1, 2, 3].map((n) => <Star key={n} size={20} filled={n <= stars} />)}
                  </span>
                ) : (
                  <span className={`mt-1 block text-[15px] leading-snug ${saved?.card ? 'font-semibold text-trail' : 'text-soft'}`}>
                    {saved?.card ? `Card ${saved.card + 1} of ${cardsOf(lesson).length}` : `${lesson.minutes} minutes`}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/** Rings that say: you are here. */
const Beacon = ({ left, className }: { left: number; className: string }) => <span aria-hidden="true" style={{ left }} className={`beacon absolute border-2 border-trail ${className}`} />

/** Pine trees beside the trail. Their size changes a little, so they do not look copied. */
function Pines({ seed }: { seed: number }) {
  const s = 0.8 + ((seed * 37) % 10) / 22
  return (
    <svg width={64 * s} height={44 * s} viewBox="0 0 64 44" aria-hidden="true" className="absolute right-2 bottom-1" fill="var(--color-page)">
      <path d="M14 4L26 34H16V44H12V34H2ZM42 0L58 34H45V44H39V34H26Z" />
    </svg>
  )
}

type Props = { modules: Module[]; game: Game; badges: Badge[]; path: Lesson['path']; onPath: (path: Lesson['path']) => void; onOpen: (goal: Goal) => void; onBadges: () => void }

export function Home({ modules, game, badges, path, onPath, onOpen, onBadges }: Props) {
  const here = useMemo(() => modules.filter((m) => m.path === path), [modules, path])
  const goal = nextGoal(here, game)
  const { action, title } = goalText(goal, here)
  const rank = rankOf(game.steps)
  const steps = Math.round(useGlide(game.steps, 'total', Math.max(0, game.steps - 60)))
  const chosen = useRef<HTMLButtonElement>(null)
  useEffect(() => void chosen.current?.scrollIntoView({ inline: 'center', block: 'nearest' }), [path])

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <header className="px-5 pt-[calc(env(safe-area-inset-top)+14px)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[28px] leading-none font-extrabold tracking-[-0.02em]">{rank.name}</h1>
            <p className="mt-1.5 text-[15px] text-soft">
              <strong className="text-ink tabular-nums">{plural(steps, 'step')}</strong>
              {rank.next && `, ${rank.next.from - game.steps} to ${rank.next.name}`}
            </p>
          </div>
          <button onClick={onBadges} className="flex min-h-12 shrink-0 items-center gap-2 rounded-pill bg-page px-4 whitespace-nowrap text-[16px] font-semibold tabular-nums">
            <Star size={20} />
            {badges.filter((b) => b.earned).length} of {badges.length}
            <span className="sr-only">badges</span>
          </button>
        </div>
      </header>
      <div className="-mt-3"><Ridge steps={game.steps} path={path} /></div>

      <div role="group" aria-label="Choose a path" className="chips flex shrink-0 gap-2 bg-page px-4 pb-3">
        {PATHS.map(({ id, name }) => {
          const lessons = modules.filter((m) => m.path === id).flatMap((m) => m.lessons)
          const done = lessons.filter((l) => game.lessons.get(l.id)?.completedAt).length
          return (
            <button
              key={id}
              ref={id === path ? chosen : undefined}
              aria-pressed={id === path}
              onClick={() => onPath(id)}
              className={`relative flex min-h-12 shrink-0 items-center gap-2 rounded-pill bg-lift px-4 text-[16px] font-bold ${id === path ? 'text-trail-ink' : ''}`}
            >
              {id === path && <motion.span layoutId="path" transition={{ type: 'spring', stiffness: 380, damping: 36 }} className="absolute inset-0 rounded-pill bg-trail" />}
              <span className="relative">{name}</span>
              <span className={`relative text-[14px] font-semibold tabular-nums ${id === path ? '' : 'text-soft'}`}>{done}/{lessons.length}</span>
            </button>
          )
        })}
      </div>

      {/* Reversed, so the screen opens at the start of the trail. */}
      <div key={path} className="page-scroll appear flex min-h-0 flex-1 flex-col-reverse px-3">
        <TrailMap modules={here} game={game} goal={goal} onOpen={onOpen} />
      </div>

      <div className="rounded-t-page bg-page px-4 pt-3 pb-1">
        <button onClick={() => onOpen(goal)} className="min-h-16 w-full rounded-pill bg-trail px-6 text-trail-ink">
          <span className="block text-[15px] leading-tight font-semibold">{action}</span>
          <span className="block text-[19px] leading-tight font-extrabold">{title}</span>
        </button>
      </div>
    </main>
  )
}
