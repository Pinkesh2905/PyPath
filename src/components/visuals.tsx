import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import type { Visual } from '../content/schema'
import { CodeLine } from './Code'
import { Journey, SortBins, UrlMatch } from './game-visuals'
import { Attention, Chunker, MeaningMap, MergeTokens, NextToken, RankFusion, Temperature, TokenBill } from './llm-visuals'
import { FitCurve, Threshold, TrainLine } from './ml-visuals'
import { isMutable, NameTag, ObjectBlock, settle, tagLook } from './objects'
import { Rich } from './Rich'

type Props<K extends Visual['kind']> = { visual: Extract<Visual, { kind: K }> }

function MemorySteps({ visual }: Props<'memory-steps'>) {
  const [at, setAt] = useState(0)
  const group = useId()
  const step = visual.steps[at]!
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col rounded-well bg-well p-1.5 font-mono text-[16px]">
        {visual.steps.map((s, i) => (
          <li key={i}>
            <button
              onClick={() => setAt(i)}
              aria-current={i === at ? 'step' : undefined}
              className={`min-h-12 w-full rounded-chip px-3 text-left ${i === at ? 'bg-lift' : ''} ${i > at ? 'opacity-50' : ''}`}
            >
              <CodeLine text={s.code} />
            </button>
          </li>
        ))}
      </ol>
      <input
        type="range"
        min={0}
        max={visual.steps.length - 1}
        value={at}
        onChange={(e) => setAt(Number(e.target.value))}
        aria-label="Line of code"
        aria-valuetext={`Line ${at + 1}: ${step.code}`}
      />
      <p className="min-h-13 text-[18px]" aria-live="polite">
        <Rich>{step.say}</Rich>
      </p>
      <div className="flex flex-col gap-4">
        <AnimatePresence initial={false}>
          {step.objects.map((object) => (
            <motion.div key={object.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <ObjectBlock
                object={object}
                tags={Object.entries(step.names)
                  .filter(([, target]) => target === object.id)
                  .map(([name]) => <NameTag key={name} name={name} group={group} />)}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

function ChangeIt({ visual }: Props<'change-it'>) {
  const [picked, setPicked] = useState(0)
  const [changed, setChanged] = useState(false)
  const group = useId()
  const item = visual.items[picked]!
  const tag = <NameTag key={item.name} name={item.name} group={`${group}-${item.id}`} />
  const newObject = changed && !item.sameObject

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-1.5 rounded-pill bg-well p-1.5" role="group" aria-label="Type of object">
        {visual.items.map((it, i) => (
          <button
            key={it.id}
            aria-pressed={i === picked}
            onClick={() => {
              setPicked(i)
              setChanged(false)
            }}
            className={`min-h-12 rounded-pill font-mono text-[15px] font-semibold ${i === picked ? 'bg-lift text-ink' : 'text-soft'}`}
          >
            {it.type}
          </button>
        ))}
      </div>

      <div key={item.id} className="appear flex min-h-39 flex-col gap-3">
        <ObjectBlock
          object={{ type: item.type, value: changed && item.sameObject ? item.after : item.before }}
          tags={!newObject && tag}
          faded={newObject}
        />
        {newObject && (
          <div className="appear">
            <ObjectBlock object={{ type: item.type, value: item.after }} tags={tag} />
          </div>
        )}
      </div>

      <p className="min-h-20 text-[18px]" aria-live="polite">
        {changed ? (
          <>
            <strong className="block">{item.sameObject ? 'Same object' : 'New object'}</strong>
            <Rich>{item.say}</Rich>
          </>
        ) : (
          `This is ${isMutable(item.type) ? 'clay. It can change' : 'stone. It cannot change'}. Try it.`
        )}
      </p>
      <button
        onClick={() => setChanged(!changed)}
        className="min-h-13 rounded-pill bg-lift px-5 font-mono font-bold text-trail"
      >
        {changed ? <span className="font-sans">Start again</span> : item.action}
      </button>
    </div>
  )
}

function SameOrEqual({ visual }: Props<'same-or-equal'>) {
  const [spots, setSpots] = useState<{ a: string; b: string }>(visual.start)
  const [held, setHeld] = useState<'a' | 'b'>('b')
  const [over, setOver] = useState<string | null>(null)
  const blocks = useRef(new Map<string, HTMLElement>())
  const group = useId()

  const find = (id: string) => visual.objects.find((o) => o.id === id)!
  const [a, b] = [find(spots.a), find(spots.b)]
  const same = a.id === b.id
  // tests/python.test.ts proves this rule against real Python for every lesson.
  const equal = a.type === b.type && a.value === b.value

  /** Which object is the tag over? Measured from the tag itself, so page scroll does not matter. */
  function target(element: Element): string | null {
    const box = element.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    for (const [id, block] of blocks.current) {
      const r = block.getBoundingClientRect()
      if (x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 6 && y <= r.bottom + 6) return id
    }
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 text-center" aria-live="polite">
        {[
          { question: 'a == b', hint: 'same value?', answer: equal },
          { question: 'a is b', hint: 'same object?', answer: same },
        ].map(({ question, hint, answer }) => (
          <div key={question} className="rounded-well bg-well px-3 pt-3 pb-2.5">
            <p className="font-mono text-[17px] font-bold">{question}</p>
            <p className="text-[15px] text-soft">{hint}</p>
            <p className={`mt-1 font-mono text-[24px] font-bold ${answer ? 'text-good' : 'text-bad'}`}>
              {answer ? 'True' : 'False'}
            </p>
          </div>
        ))}
      </div>
      <p className="min-h-13 text-[17px]">
        <Rich>{same ? visual.say.sameObject : equal ? visual.say.equalOnly : visual.say.different}</Rich>
      </p>
      <div className="flex flex-col gap-2">
        {visual.objects.map((object) => (
          <div
            key={object.id}
            ref={(element) => {
              if (element) blocks.current.set(object.id, element)
              return () => void blocks.current.delete(object.id)
            }}
            onClick={() => setSpots({ ...spots, [held]: object.id })}
            className={`pressable flex min-h-18 items-center gap-3 ${isMutable(object.type) ? 'clay' : 'stone'} py-2 pr-3 pl-5 text-object-ink outline-3 ${over === object.id ? 'outline-trail' : 'outline-transparent'}`}
          >
            <p className="flex-1 font-mono text-[19px] font-bold">{object.value}</p>
            {(['a', 'b'] as const)
              .filter((name) => spots[name] === object.id)
              .map((name) => (
                <motion.button
                  key={name}
                  layoutId={`${group}-${name}`}
                  transition={settle}
                  drag
                  dragSnapToOrigin
                  dragMomentum={false}
                  whileDrag={{ scale: 1.15, zIndex: 10 }}
                  onDragStart={() => setHeld(name)}
                  onDrag={(event) => setOver(target((event.target as Element).closest('button') ?? (event.target as Element)))}
                  onDragEnd={(event) => {
                    const id = target((event.target as Element).closest('button') ?? (event.target as Element))
                    setOver(null)
                    if (id) setSpots((old) => ({ ...old, [name]: id }))
                  }}
                  onClick={(event) => {
                    event.stopPropagation()
                    setHeld(name)
                  }}
                  aria-label={`Tag ${name}. ${held === name ? 'Picked. Tap an object to move it there.' : 'Tap to pick.'}`}
                  aria-pressed={held === name}
                  className="relative grid min-h-13 min-w-13 touch-none place-items-center"
                >
                  <span className={`${tagLook} ${held === name ? '' : 'opacity-80'}`}>{name}</span>
                </motion.button>
              ))}
          </div>
        ))}
      </div>
      <p className="text-[15px] text-soft">You can also tap a tag, then tap an object.</p>
    </div>
  )
}

export function VisualView({ visual }: { visual: Visual }) {
  switch (visual.kind) {
    case 'memory-steps':
      return <MemorySteps visual={visual} />
    case 'change-it':
      return <ChangeIt visual={visual} />
    case 'same-or-equal':
      return <SameOrEqual visual={visual} />
    case 'journey':
      return <Journey visual={visual} />
    case 'url-match':
      return <UrlMatch visual={visual} />
    case 'sort-bins':
      return <SortBins visual={visual} />
    case 'train-line':
      return <TrainLine visual={visual} />
    case 'fit-curve':
      return <FitCurve visual={visual} />
    case 'threshold':
      return <Threshold visual={visual} />
    case 'next-token':
      return <NextToken visual={visual} />
    case 'merge-tokens':
      return <MergeTokens visual={visual} />
    case 'meaning-map':
      return <MeaningMap visual={visual} />
    case 'attention':
      return <Attention visual={visual} />
    case 'temperature':
      return <Temperature visual={visual} />
    case 'chunker':
      return <Chunker visual={visual} />
    case 'rank-fusion':
      return <RankFusion visual={visual} />
    case 'token-bill':
      return <TokenBill visual={visual} />
  }
}
