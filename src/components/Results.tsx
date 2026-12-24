import { motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { sparks, useGlide } from '../lib/motion'
import { rankOf, streakNow, type Badge, type Game } from '../lib/game'
import { BadgeMark } from './Badges'
import { plural } from '../lib/words'
import { Pip, type Mood } from './Pip'
import { Ridge } from './Ridge'

/** Three marks that arrive one after another. */
export function Marks({ count, label, render }: { count: number; label: string; render: (on: boolean) => ReactNode }) {
  return (
    <div className="flex gap-2" role="img" aria-label={label}>
      {[1, 2, 3].map((n) => (
        <motion.span
          key={n}
          initial={{ opacity: 0, scale: 0.4, rotate: -18 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 20, delay: 0.12 + n * 0.16 }}
        >
          {render(n <= count)}
        </motion.span>
      ))}
    </div>
  )
}

type Props = {
  title: string
  marks: ReactNode
  children: ReactNode
  before: Game
  after: Game
  badges: (game: Game) => Badge[]
  actions: ReactNode
  mood?: Mood
}

/** The screen after a lesson or a checkpoint: what you did, and what you earned. */
export function Results({ title, marks, children, before, after, badges, actions, mood = 'cheer' }: Props) {
  const had = new Set(badges(before).filter((b) => b.earned).map((b) => b.id))
  const fresh = badges(after).filter((b) => b.earned && !had.has(b.id))
  const earned = after.steps - before.steps
  const rank = rankOf(after.steps)
  const rankUp = rank.name !== rankOf(before.steps).name
  const { current } = streakNow(after)
  const total = useGlide(after.steps, 'total', before.steps)
  const prize = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (mood !== 'cheer') return
    const timers = [320, 480, 640].map((ms, i) => setTimeout(() => sparks(prize.current?.children[0]?.children[i], 12), ms))
    return () => timers.forEach(clearTimeout)
  }, [mood])
  const longer = current > streakNow(before).current || (current === 1 && ![...before.days.values()].some((d) => d.finished))

  return (
    <main className="flex h-full flex-col pt-[calc(env(safe-area-inset-top)+28px)]">
      <div className="page-scroll flex min-h-0 flex-1 flex-col gap-5 px-6 pb-6">
        <div className="flex items-end justify-between gap-3">
          <div ref={prize}>{marks}</div>
          <Pip mood={mood} size={84} />
        </div>
        <h1 className="text-[36px] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance">{title}</h1>
        <div className="text-[18px]">{children}</div>
        <section aria-label="Steps" className="flex flex-col gap-2">
          <p className="flex items-baseline justify-between">
            <strong className="text-[24px] text-trail tabular-nums">{earned ? `+${plural(earned, 'step')}` : 'No new steps'}</strong>
            <span className="text-[16px] text-soft tabular-nums">{Math.round(total)} in total</span>
          </p>
          <Ridge steps={after.steps} from={before.steps} />
          {!earned && <p className="text-[16px] text-soft">Each question pays steps only once. New lessons bring more.</p>}
        </section>
        {rankUp && <p className="text-[20px]">Your new rank: <strong className="text-trail">{rank.name}</strong></p>}
        {longer && <p className="text-[18px]">{current === 1 ? 'Day 1 of a new streak.' : `${plural(current, 'day')} in a row. Keep walking.`}</p>}
        {fresh.map((badge) => (
          <motion.div
            key={badge.id}
            initial={{ opacity: 0, rotateY: -90 }}
            animate={{ opacity: 1, rotateY: 0 }}
            transition={{ type: 'spring', stiffness: 140, damping: 16, delay: 0.9 }}
            style={{ transformPerspective: 700, originX: 0 }}
            className="flex items-center gap-4"
          >
            <BadgeMark badge={badge} />
            <span>
              <span className="block text-[15px] text-soft">New badge</span>
              <span className="block text-[19px] leading-tight font-bold">{badge.name}</span>
            </span>
          </motion.div>
        ))}
      </div>
      <div className="flex flex-col gap-2 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">{actions}</div>
    </main>
  )
}

export function BigButton({ small, children, onClick }: { small?: string; children: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="min-h-17 rounded-pill bg-trail px-6 text-trail-ink">
      {small && <span className="block text-[15px] leading-tight font-semibold">{small}</span>}
      <span className="block text-[19px] leading-tight font-extrabold">{children}</span>
    </button>
  )
}

export const PlainButton = ({ children, onClick }: { children: string; onClick: () => void }) => (
  <button onClick={onClick} className="min-h-14 rounded-pill px-6 text-[18px] font-bold">
    {children}
  </button>
)
