import { Reorder, useDragControls } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { Exercise, Option } from '../content/schema'
import { buzz } from '../lib/haptics'
import { sparks } from '../lib/motion'
import { CodeBlock, CodeLine, codeText } from './Code'
import { CodeRequest } from './CodeRequest'
import { Check, Close, Grip } from './icons'
import { settle } from './objects'
import { Pip } from './Pip'
import { Rich } from './Rich'

type Of<T extends Exercise['type']> = Extract<Exercise, { type: T }>
/** Tell the lesson about every try. The first one counts for review later. */
type Props<T extends Exercise['type']> = { exercise: Of<T>; onTry: (right: boolean) => void }

function Feedback({ right, children }: { right: boolean; children: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Braces matter: new Chrome versions return a promise here, and an effect must not return one.
    void box.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    if (!right) return
    const timer = setTimeout(() => sparks(box.current?.querySelector('svg'), 18), 160)
    return () => clearTimeout(timer)
  }, [right])
  return (
    <div ref={box} role="status" className={`${right ? 'pop' : 'nudge'} flex gap-3 rounded-well border-2 p-4 ${right ? 'border-good' : 'border-bad'}`}>
      <Pip mood={right ? 'cheer' : 'oops'} size={46} />
      <div className="min-w-0 flex-1">
        <p className={`flex items-center gap-1.5 font-bold ${right ? 'text-good' : 'text-bad'}`}>
          {right ? <Check size={20} /> : <Close size={20} />}
          {right ? 'Correct' : 'Not yet'}
        </p>
        <p><Rich>{children}</Rich></p>
      </div>
    </div>
  )
}

/** A list of answers. After a wrong tap it says why, and the learner can try again. */
function Options({
  options,
  isCode,
  onPick,
}: {
  options: Option[]
  isCode: boolean
  onPick: (option: Option) => void
}) {
  const [tried, setTried] = useState<Option[]>([])
  const last = tried.at(-1)
  const solved = last?.correct ?? false
  /** Spaces that every answer starts with. Leaving them out gives the code more room. */
  const indent = Math.min(...options.map((o) => o.text.length - o.text.trimStart().length))

  function pick(option: Option) {
    setTried([...tried, option])
    buzz(option.correct)
    onPick(option)
  }

  return (
    <div className="flex flex-col gap-2">
      {options.map((option) => {
        const used = tried.includes(option)
        const mark = !used ? 'border-line bg-page' : option.correct ? 'border-good' : 'border-bad'
        return (
          <button
            key={option.text}
            onClick={() => pick(option)}
            disabled={solved || used}
            className={`flex min-h-14 items-center gap-3 rounded-well border-2 px-4 py-3 text-left ${mark} ${solved && !option.correct ? 'text-soft' : ''}`}
          >
            <span className={`flex-1 ${isCode ? codeText : ''}`}>{isCode ? option.text.split('\n').map((line, i) => <CodeLine key={i} text={line.slice(indent)} />) : <Rich>{option.text}</Rich>}</span>
            {used && (option.correct ? <Check size={20} /> : <Close size={20} />)}
          </button>
        )
      })}
      {last && (
        <Feedback key={last.text} right={last.correct}>
          {last.why}
        </Feedback>
      )}
    </div>
  )
}

function GuessOutput({ exercise, onTry }: Props<'guess-output'>) {
  return (
    <>
      <CodeBlock code={exercise.code} />
      <Options options={exercise.options} isCode onPick={(o) => onTry(o.correct)} />
    </>
  )
}

function MultipleChoice({ exercise, onTry }: Props<'multiple-choice'>) {
  return <Options options={exercise.options} isCode={false} onPick={(o) => onTry(o.correct)} />
}

function FillBlank({ exercise, onTry }: Props<'fill-blank'>) {
  const [picked, setPicked] = useState<Option | null>(null)
  const blank = (
    <span
      className={`rounded-[4px] border-b-2 px-1 ${picked ? (picked.correct ? 'border-good' : 'border-bad') : 'border-trail px-7'}`}
    >
      {picked?.text ?? ''}
    </span>
  )
  return (
    <>
      <CodeBlock code={exercise.code} blank={blank} />
      <Options
        options={exercise.options}
        isCode
        onPick={(o) => {
          setPicked(o)
          onTry(o.correct)
        }}
      />
    </>
  )
}

function FixBug({ exercise, onTry }: Props<'fix-bug'>) {
  const [wrongLine, setWrongLine] = useState<number | null>(null)
  const [found, setFound] = useState(false)
  const [fix, setFix] = useState<Option | null>(null)

  function tapLine(line: number) {
    if (line === exercise.brokenLine) {
      setFound(true)
      setWrongLine(null)
    } else {
      setWrongLine(line)
      buzz(false)
      onTry(false)
    }
  }

  return (
    <>
      <ol className="flex flex-col rounded-well bg-well p-1.5">
        {exercise.code.split('\n').map((text, i) => {
          const broken = found && i + 1 === exercise.brokenLine
          return (
            <li key={i}>
              <button
                onClick={() => tapLine(i + 1)}
                disabled={found}
                className={`${codeText} min-h-12 w-full rounded-chip px-3 py-2 text-left ${broken || wrongLine === i + 1 ? 'bg-lift' : ''} ${found && !broken ? 'opacity-60' : ''}`}
              >
                <CodeLine text={broken && fix ? fix.text : text} />
              </button>
            </li>
          )
        })}
      </ol>
      {wrongLine !== null && (
        <Feedback key={wrongLine} right={false}>
          {exercise.hint}
        </Feedback>
      )}
      {found && (
        <div className="appear flex flex-col gap-3">
          <p className="font-bold">You found the line. How should it look?</p>
          <Options
            options={exercise.options}
            isCode
            onPick={(o) => {
              setFix(o)
              onTry(o.correct)
            }}
          />
        </div>
      )}
    </>
  )
}

function ArrangeRow({ text, id, picked, solved, onTap }: { text: string; id: number; picked: boolean; solved: boolean; onTap: () => void }) {
  const controls = useDragControls()
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      transition={settle}
      className={`flex items-stretch rounded-well border-2 bg-well ${picked ? 'border-trail' : solved ? 'border-good' : 'border-line'}`}
    >
      <button onClick={onTap} disabled={solved} aria-pressed={picked} className={`${codeText} min-h-13 flex-1 px-4 text-left`}>
        <CodeLine text={text} />
      </button>
      {!solved && (
        <span onPointerDown={(e) => controls.start(e)} className="grid w-14 touch-none place-items-center text-soft" aria-hidden="true">
          <Grip />
        </span>
      )}
    </Reorder.Item>
  )
}

function ArrangeLines({ exercise, onTry }: Props<'arrange-lines'>) {
  const { lines } = exercise
  const [order, setOrder] = useState(exercise.shuffled)
  const [picked, setPicked] = useState<number | null>(null)
  const [result, setResult] = useState<{ right: boolean; say: string } | null>(null)
  const solved = result?.right ?? false

  function change(next: number[]) {
    setOrder(next)
    if (!solved) setResult(null)
  }

  function tap(line: number) {
    if (picked === null) return setPicked(line)
    if (picked !== line) change(order.map((i) => (i === picked ? line : i === line ? picked : i)))
    setPicked(null)
  }

  function check() {
    // Compare the text, because two lines can be the same.
    const accepted = [lines.map((_, i) => i), ...(exercise.alsoCorrect ?? [])]
    const firstWrong = (answer: number[]) => answer.findIndex((line, at) => lines[line]!.text !== lines[order[at]!]!.text)
    const right = accepted.some((answer) => firstWrong(answer) === -1)
    setPicked(null)
    buzz(right)
    onTry(right)
    if (right) return setResult({ right, say: exercise.success })
    // Explain using the correct order that is closest to what the learner made.
    const best = accepted.reduce((a, b) => (firstWrong(b) > firstWrong(a) ? b : a))
    const at = firstWrong(best)
    setResult({ right, say: `Look at line ${at + 1}. ${lines[best[at]!]!.why}` })
  }

  return (
    <>
      <p className="text-soft">Drag a line by its handle, or tap two lines to swap them.</p>
      <Reorder.Group axis="y" values={order} onReorder={change} className="flex flex-col gap-2">
        {order.map((id) => (
          <ArrangeRow key={id} id={id} text={lines[id]!.text} picked={picked === id} solved={solved} onTap={() => tap(id)} />
        ))}
      </Reorder.Group>
      {!solved && (
        <button onClick={check} className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail">
          Check my order
        </button>
      )}
      {result && (
        <Feedback key={result.say} right={result.right}>
          {result.say}
        </Feedback>
      )}
    </>
  )
}

export function ExerciseView(props: { exercise: Exercise; onTry: (right: boolean) => void }) {
  const request = 'request' in props.exercise ? props.exercise.request : undefined
  return (
    <>
      {request && <CodeRequest url={request} />}
      <ByType {...props} />
    </>
  )
}

function ByType({ exercise, onTry }: { exercise: Exercise; onTry: (right: boolean) => void }) {
  switch (exercise.type) {
    case 'guess-output':
      return <GuessOutput exercise={exercise} onTry={onTry} />
    case 'fix-bug':
      return <FixBug exercise={exercise} onTry={onTry} />
    case 'fill-blank':
      return <FillBlank exercise={exercise} onTry={onTry} />
    case 'arrange-lines':
      return <ArrangeLines exercise={exercise} onTry={onTry} />
    case 'multiple-choice':
      return <MultipleChoice exercise={exercise} onTry={onTry} />
  }
}
