import type { ReactNode } from 'react'
import type { Badge } from '../lib/game'
import { Back, Case, Flag, Lantern, Return, Star, Sun } from './icons'

const marks: Record<string, ReactNode> = {
  first: '1',
  clean: <Star size={30} />,
  comeback: <Return size={28} />,
  'run-6': '6',
  'run-15': '15',
  'days-3': '3d',
  'days-7': '7d',
  lanterns: <Lantern lit size={32} />,
  memory: '4x',
  quests: <Sun size={30} />,
  'round-phone': 'R1',
  'round-technical': 'R2',
  'round-final': 'R3',
  builder: <Case size={30} />,
}

export function BadgeMark({ badge }: { badge: Badge }) {
  return (
    <span
      className={`grid size-15 shrink-0 place-items-center rounded-well border-[3px] text-[21px] font-extrabold ${badge.earned ? 'border-trail bg-lift text-trail' : 'border-lift text-soft opacity-60 grayscale'}`}
    >
      {marks[badge.id] ?? <Flag size={28} />}
    </span>
  )
}

export function Badges({ badges, onClose }: { badges: Badge[]; onClose: () => void }) {
  const list = badges.toSorted((a, b) => Number(b.earned) - Number(a.earned))
  return (
    <main className="flex h-full flex-col pt-[calc(env(safe-area-inset-top)+16px)]">
      <h1 className="px-5 pb-4 text-[30px] leading-none font-extrabold tracking-[-0.02em]">Badges</h1>
      <ul className="page-scroll flex min-h-0 flex-1 flex-col gap-5 px-5 pb-6">
        {list.map((badge) => (
          <li key={badge.id} className="flex items-center gap-4">
            <BadgeMark badge={badge} />
            <span>
              <span className={`block text-[19px] leading-tight font-bold ${badge.earned ? '' : 'text-soft'}`}>
                {badge.name}
                {badge.earned && <span className="sr-only">, earned</span>}
              </span>
              <span className="block text-[16px] leading-snug text-soft">{badge.how}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
        <button onClick={onClose} className="flex min-h-15 w-full items-center justify-center gap-1 rounded-pill bg-page text-[18px] font-bold">
          <Back size={22} />
          Back
        </button>
      </div>
    </main>
  )
}
