import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'
import type { Visual } from '../content/schema'
import { buzz } from '../lib/haptics'
import { Check, Close } from './icons'
import { settle } from './objects'
import { Rich } from './Rich'

type Props<K extends Visual['kind']> = { visual: Extract<Visual, { kind: K }> }

export function Journey({ visual }: Props<'journey'>) {
  const [at, setAt] = useState(0)
  const stop = visual.stops[at]!
  const last = at === visual.stops.length - 1
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1">
        {visual.stops.map((s, i) => (
          <li
            key={i}
            aria-current={i === at ? 'step' : undefined}
            style={{ marginLeft: s.depth * 14, marginRight: s.depth * 4 }}
            className={`flex min-h-9 items-center gap-2 rounded-chip px-3 text-[16px] font-semibold ${i === at ? 'bg-lift' : 'bg-well'} ${i > at ? 'text-soft' : ''}`}
          >
            <span className="flex-1">{s.name}</span>
            {i === at && (
              <motion.span layoutId="parcel" transition={settle} className="rounded-[5px] bg-trail px-2 text-[15px] font-bold whitespace-nowrap text-trail-ink">
                {s.carries}
              </motion.span>
            )}
            {i < at && <Check size={18} />}
          </li>
        ))}
      </ol>
      <p className="min-h-20 text-[18px]" aria-live="polite">
        <Rich>{stop.say}</Rich>
      </p>
      <button onClick={() => setAt(last ? 0 : at + 1)} className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail">
        {last ? 'Start again' : visual.button}
      </button>
      <p className="text-[15px] text-soft">{visual.note ?? 'Simulated. Django does not run on the phone.'}</p>
    </div>
  )
}

export function UrlMatch({ visual }: Props<'url-match'>) {
  const [round, setRound] = useState(0)
  /** What the learner tapped: a pattern number, or -1 for "nothing". */
  const [guess, setGuess] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const finished = round === visual.tries.length
  const current = visual.tries[Math.min(round, visual.tries.length - 1)]!
  const answer = current.match ?? -1

  function pick(choice: number) {
    setGuess(choice)
    buzz(choice === answer)
    if (choice === answer) setScore(score + 1)
  }

  if (finished)
    return (
      <Finished
        score={score}
        total={visual.tries.length}
        onAgain={() => {
          setRound(0)
          setGuess(null)
          setScore(0)
        }}
      />
    )

  const row = (choice: number, content: React.ReactNode) => {
    const shown = guess !== null
    const isAnswer = shown && choice === answer
    // After a guess, show where Django stopped looking.
    const skipped = shown && answer >= 0 && choice > answer
    return (
      <button
        key={choice}
        onClick={() => pick(choice)}
        disabled={shown}
        className={`flex min-h-12 items-center gap-2 rounded-well border-2 px-3 py-1 text-left font-mono text-[15px] ${isAnswer ? 'border-good' : shown && choice === guess ? 'border-bad' : 'border-line'} ${skipped ? 'opacity-45' : ''}`}
      >
        <span className="min-w-0 flex-1 break-words">{content}</span>
        {isAnswer && <Check size={20} />}
        {shown && !isAnswer && choice === guess && <Close size={20} />}
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-[15px] text-soft">
          Address {round + 1} of {visual.tries.length}
        </p>
        <p className="font-mono text-[21px] font-bold break-words text-trail">{current.url}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        {visual.patterns.map((p, i) => row(
            i,
            <span className="flex flex-wrap justify-between gap-x-3">
              {p.route}
              <span className="text-soft">{p.view}</span>
            </span>,
          ))}
        {row(-1, <span className="font-sans text-[17px] font-semibold">Nothing matches: 404</span>)}
      </div>
      <div className="min-h-24" aria-live="polite">
        {guess !== null && (
          <p className="appear text-[17px]">
            <strong className={`block ${guess === answer ? 'text-good' : 'text-bad'}`}>
              {guess === answer ? 'Correct' : 'Not this time'}
              {current.gets && <span className="font-mono text-ink"> {current.gets}</span>}
            </strong>
            <Rich>{current.say}</Rich>
          </p>
        )}
      </div>
      {guess !== null && (
        <button
          onClick={() => {
            setRound(round + 1)
            setGuess(null)
          }}
          className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail"
        >
          {round === visual.tries.length - 1 ? 'See my score' : 'Next address'}
        </button>
      )}
      <p className="text-[15px] text-soft">Simulated. The answers come from real Django 6.1.</p>
    </div>
  )
}

function Finished({ score, total, onAgain }: { score: number; total: number; onAgain: () => void }) {
  return (
    <div className="appear flex flex-col gap-4 rounded-well bg-well p-5">
      <p className="font-mono text-[40px] leading-none font-bold text-trail">
        {score}/{total}
      </p>
      <p className="text-[18px]">{score === total ? 'All of them. You have got this idea.' : 'Good practice. Play once more to get them all.'}</p>
      <button onClick={onAgain} className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail">
        Play again
      </button>
    </div>
  )
}

export function SortBins({ visual }: Props<'sort-bins'>) {
  const [at, setAt] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const bins = useRef(new Map<string, HTMLElement>())
  const item = visual.items[at]

  if (!item)
    return (
      <Finished
        score={score}
        total={visual.items.length}
        onAgain={() => {
          setAt(0)
          setScore(0)
        }}
      />
    )

  const right = chosen === item.bin

  function drop(bin: string) {
    if (chosen || !item) return
    setChosen(bin)
    buzz(bin === item.bin)
    if (bin === item.bin) setScore(score + 1)
  }

  /** The box under the finger. A little above the box counts too, because the card hides it. */
  function binAt({ x, y }: { x: number; y: number }): string | null {
    for (const [id, bin] of bins.current) {
      const r = bin.getBoundingClientRect()
      if (x >= r.left && x <= r.right && y >= r.top - 32 && y <= r.bottom + 32) return id
    }
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] text-soft">
        Card {at + 1} of {visual.items.length}. Drag it down, or tap a box.
      </p>
      <div className="relative z-10 min-h-28">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={at}
            drag={!chosen}
            dragSnapToOrigin
            dragMomentum={false}
            whileDrag={{ scale: 1.04 }}
            onDrag={(_, { point }) => setOver(binAt(point))}
            onDragEnd={(_, { point }) => {
              const bin = binAt(point)
              setOver(null)
              if (bin) drop(bin)
            }}
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={settle}
            className={`grid min-h-28 touch-none place-items-center rounded-well p-4 text-center text-[19px] leading-snug font-bold ${chosen ? 'bg-lift' : 'bg-trail text-trail-ink'}`}
          >
            <span>
              <Rich>{item.text}</Rich>
            </span>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${visual.bins.length}, minmax(0, 1fr))` }}>
        {visual.bins.map((bin) => (
          <button
            key={bin.id}
            ref={(element) => {
              if (element) bins.current.set(bin.id, element)
              return () => void bins.current.delete(bin.id)
            }}
            onClick={() => drop(bin.id)}
            disabled={chosen !== null}
            className={`min-h-22 rounded-well border-2 px-2 text-[17px] leading-tight font-bold ${chosen && bin.id === item.bin ? 'border-good' : chosen === bin.id ? 'border-bad' : over === bin.id ? 'border-trail bg-lift' : 'border-line'}`}
          >
            <Rich>{bin.name}</Rich>
          </button>
        ))}
      </div>
      <div className="min-h-20" aria-live="polite">
        {chosen && (
          <p className="appear text-[17px]">
            <strong className={`block ${right ? 'text-good' : 'text-bad'}`}>{right ? 'Correct' : 'Not this time'}</strong>
            <Rich>{item.why}</Rich>
          </p>
        )}
      </div>
      {chosen && (
        <button
          onClick={() => {
            setChosen(null)
            setAt(at + 1)
          }}
          className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail"
        >
          {at === visual.items.length - 1 ? 'See my score' : 'Next card'}
        </button>
      )}
    </div>
  )
}
