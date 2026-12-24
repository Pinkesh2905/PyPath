import { useState } from 'react'
import type { Lesson } from '../content/schema'
import { Check } from './icons'
import { PipSays } from './Pip'
import { Rich } from './Rich'

const soft = 'min-h-13 rounded-pill bg-lift px-5 font-bold text-trail'

function FollowUp({ question, answer }: Lesson['interview']['followUps'][number]) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-3 border-t-2 border-line pt-4">
      <p className="text-[19px] leading-snug font-bold"><Rich>{question}</Rich></p>
      {open ? <p className="appear text-[18px]"><Rich>{answer}</Rich></p> : <button onClick={() => setOpen(true)} className={soft}>Answer aloud, then look</button>}
    </div>
  )
}

/** Pip asks an interview question. The learner answers aloud, then ticks the points that were in the answer. */
export function Speak({ lesson, followUps, onSaid }: { lesson: Lesson; followUps: Lesson['interview']['followUps']; onSaid: (points: number) => void }) {
  const [shown, setShown] = useState(false)
  const [ticked, setTicked] = useState<string[]>([])
  const { question, answer, points } = lesson.interview

  function toggle(point: string) {
    const next = ticked.includes(point) ? ticked.filter((p) => p !== point) : [...ticked, point]
    setTicked(next)
    onSaid(next.length)
  }

  return (
    <>
      <PipSays mood={!shown ? 'listen' : ticked.length === points.length ? 'cheer' : 'stand'}>
        <h2 className="text-[20px] leading-snug font-bold"><Rich>{question}</Rich></h2>
      </PipSays>
      {!shown ? (
        <>
          <p>Say your answer aloud, in your own words. Take your time. Then check yourself.</p>
          <button
            onClick={() => {
              setShown(true)
              onSaid(0)
            }}
            className={soft}
          >
            I said it. Show the points
          </button>
        </>
      ) : (
        <div className="appear flex flex-col gap-5">
          <div role="group" aria-label="Points of a good answer" className="flex flex-col gap-2">
            <p>Tap each point that you said.</p>
            {points.map((point) => {
              const on = ticked.includes(point)
              return (
                <button key={point} aria-pressed={on} onClick={() => toggle(point)} className={`flex min-h-13 items-center gap-3 rounded-well border-2 px-4 py-2 text-left font-semibold ${on ? 'border-good bg-lift' : 'border-line'}`}>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-[6px] ${on ? 'bg-good text-status-ink' : 'border-2 border-line'}`}>{on && <Check size={18} />}</span>
                  <span><Rich>{point}</Rich></span>
                </button>
              )
            })}
          </div>
          <div>
            <h3 className="mb-1 font-bold text-trail">A good answer</h3>
            <p className="text-[19px] leading-[1.55]"><Rich>{answer}</Rich></p>
          </div>
          {followUps.length > 0 && (
            <div className="flex flex-col gap-4">
              <h3 className="font-bold text-trail">They may ask next</h3>
              {followUps.map((f) => <FollowUp key={f.question} {...f} />)}
            </div>
          )}
        </div>
      )}
    </>
  )
}
