import type { ReactNode } from 'react'
import { Close } from './icons'

export const Heading = ({ children, right }: { children: string; right?: string }) => (
  <h2 className="mb-2.5 flex items-baseline justify-between text-[21px] leading-tight font-extrabold">
    {children}
    {right && <span className="text-[15px] font-semibold text-trail">{right}</span>}
  </h2>
)

/** A screen for one question at a time: close button, the question, one big button. */
export function QuestionScreen({ title, count, onClose, children, action, disabled, onAction, cardKey }: {
  title: string
  count: string
  onClose: () => void
  children: ReactNode
  action: string
  disabled?: boolean
  onAction: () => void
  cardKey: string
}) {
  return (
    <main className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      <header className="flex items-center gap-2 py-2 pr-6 pl-2">
        <button onClick={onClose} aria-label="Close" className="grid size-12 place-items-center rounded-pill"><Close /></button>
        <h1 className="flex-1 text-[17px] font-bold">{title}</h1>
        <p className="text-[16px] text-soft tabular-nums">{count}</p>
      </header>
      <section key={cardKey} className="appear mx-4 min-h-0 flex-1 overflow-hidden rounded-page bg-page">
        <div className="page-scroll h-full">
          <div className="flex min-h-full flex-col gap-5 px-5 pt-7 pb-8">{children}</div>
        </div>
      </section>
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
        <button onClick={onAction} disabled={disabled} className="min-h-15 w-full rounded-pill bg-trail text-[18px] font-bold text-trail-ink disabled:bg-page disabled:text-soft">
          {action}
        </button>
      </div>
    </main>
  )
}
