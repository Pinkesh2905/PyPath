import type { ReactNode } from 'react'
import { Case, Signpost, Sun } from './icons'

export type Tab = 'trail' | 'today' | 'career'
const tabs: { id: Tab; name: string; icon: ReactNode }[] = [
  { id: 'trail', name: 'Trail', icon: <Signpost /> },
  { id: 'today', name: 'Today', icon: <Sun /> },
  { id: 'career', name: 'Career', icon: <Case /> },
]

export function Tabs({ tab, waiting, onTab }: { tab: Tab; waiting: number; onTab: (tab: Tab) => void }) {
  return (
    <nav aria-label="Main" className="flex bg-page px-3 pb-[env(safe-area-inset-bottom)]">
      {tabs.map(({ id, name, icon }) => (
        <button key={id} aria-current={id === tab ? 'page' : undefined} onClick={() => onTab(id)} className={`relative flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 rounded-well text-[14px] leading-none font-bold ${id === tab ? 'text-trail' : 'text-soft'}`}>
          {icon}
          {name}
          {id === 'today' && waiting > 0 && (
            <span className="absolute top-1.5 left-1/2 ml-2.5 grid h-5 min-w-5 place-items-center rounded-pill bg-trail px-1 text-[13px] text-trail-ink tabular-nums">
              {waiting}
              <span className="sr-only">to review</span>
            </span>
          )}
        </button>
      ))}
    </nav>
  )
}
