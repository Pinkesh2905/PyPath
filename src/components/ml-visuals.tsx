import { useMemo, useState } from 'react'
import type { Visual } from '../content/schema'
import { curveError, fitCurve, lineError, scores, trainStep, type Point } from '../lib/ml'
import { Rich } from './Rich'

type Props<K extends Visual['kind']> = { visual: Extract<Visual, { kind: K }> }

const W = 300
const H = 170
const MadeUp = () => <p className="text-[15px] text-soft">Small made-up data. The maths is real.</p>

/** Turns data numbers into places on the little chart. */
function scale(points: readonly Point[], fromZero = false) {
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const [x0, x1] = [fromZero ? 0 : Math.min(...xs), Math.max(...xs)]
  const pad = (Math.max(...ys) - Math.min(...ys)) * 0.25
  const [y0, y1] = [fromZero ? 0 : Math.min(...ys) - pad, Math.max(...ys) + pad]
  return {
    x: (x: number) => 14 + ((x - x0) / (x1 - x0)) * (W - 28),
    y: (y: number) => H - 14 - ((y - y0) / (y1 - y0)) * (H - 28),
    x0,
    x1,
  }
}

function Bar({ name, value, max }: { name: string; value: number; max: number }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] items-center gap-3 text-[16px]">
      <span>{name}</span>
      <span className="h-3 overflow-hidden rounded-pill bg-well">
        <span
          className="block h-full origin-left rounded-pill bg-trail"
          style={{ transform: `scaleX(${Math.min(1, Math.max(0.02, value / max))})`, transition: 'transform 260ms var(--ease-settle)' }}
        />
      </span>
    </div>
  )
}

export function TrainLine({ visual }: Props<'train-line'>) {
  const { points, rate, steps, say } = visual
  const [weights, setWeights] = useState([0])
  const [input, setInput] = useState(points[1]![0])
  const w = weights.at(-1)!
  const done = weights.length - 1
  const ready = done >= steps
  const s = scale(points, true)
  const error = lineError(w, points)
  const guess = w * input

  return (
    <div className="flex flex-col gap-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-well bg-well" role="img" aria-label={`The model line after ${done} steps`}>
        <line
          x1={s.x(0)}
          y1={s.y(0)}
          x2={s.x(s.x1)}
          y2={s.y(w * s.x1)}
          stroke="var(--color-trail)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {points.map(([x, y]) => (
          <circle key={x} cx={s.x(x)} cy={s.y(y)} r="6" fill="var(--color-ink)" />
        ))}
        {ready && <circle cx={s.x(input)} cy={s.y(guess)} r="9" fill="none" stroke="var(--color-good)" strokeWidth="4" />}
      </svg>
      {ready ? (
        <div className="appear">
          <label className="text-[18px] font-bold">
            {visual.xName}: {input}
            <input
              type="range"
              min={0}
              max={s.x1}
              step={s.x1 / 20}
              value={input}
              onChange={(e) => setInput(Number(e.target.value))}
            />
          </label>
          <p className="text-[18px]" aria-live="polite">
            The model guesses <strong className="font-mono text-good">{guess.toFixed(1)}</strong> {visual.yName}.
          </p>
        </div>
      ) : (
        <Bar name={`Error: ${error < 10 ? error.toFixed(2) : Math.round(error)}`} value={error} max={lineError(0, points)} />
      )}
      <p className="min-h-13 text-[17px]">
        <Rich>{ready ? say.ready : done === 0 ? say.start : say.training}</Rich>
      </p>
      <button
        onClick={() => setWeights(ready ? [0] : [...weights, trainStep(w, points, rate)])}
        className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail"
      >
        {ready ? 'Start again' : `Train one step (${done} of ${steps})`}
      </button>
      <MadeUp />
    </div>
  )
}

export function FitCurve({ visual }: Props<'fit-curve'>) {
  const { train, test, maxDegree, best, say } = visual
  const [degree, setDegree] = useState(1)
  const [showNew, setShowNew] = useState(false)
  const s = useMemo(() => scale([...train, ...test]), [train, test])
  const curves = useMemo(
    () =>
      Array.from({ length: maxDegree }, (_, i) => {
        const curve = fitCurve(train, i + 1)
        const path = Array.from({ length: 121 }, (_, k) => {
          const x = s.x0 + ((s.x1 - s.x0) * k) / 120
          return `${k ? 'L' : 'M'}${s.x(x).toFixed(1)} ${Math.max(-40, Math.min(H + 40, s.y(curve(x)))).toFixed(1)}`
        }).join('')
        return { path, seen: curveError(curve, train), fresh: curveError(curve, test) }
      }),
    [train, test, maxDegree, s],
  )
  const now = curves[degree - 1]!
  const max = Math.max(curves[0]!.seen, curves[0]!.fresh)

  return (
    <div className="flex flex-col gap-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-well bg-well" role="img" aria-label={`Curve with wiggle level ${degree}`}>
        <path d={now.path} fill="none" stroke="var(--color-trail)" strokeWidth="3.5" strokeLinejoin="round" />
        {train.map(([x, y]) => (
          <circle key={x} cx={s.x(x)} cy={s.y(y)} r="6" fill="var(--color-ink)" />
        ))}
        {showNew &&
          test.map(([x, y]) => (
            <rect key={x} x={s.x(x) - 5} y={s.y(y) - 5} width="10" height="10" fill="none" stroke="var(--color-good)" strokeWidth="3" />
          ))}
      </svg>
      <label className="text-[17px] font-bold">
        Wiggle level {degree}
        <input type="range" min={1} max={maxDegree} value={degree} onChange={(e) => setDegree(Number(e.target.value))} />
      </label>
      <div className="flex flex-col gap-2">
        <Bar name="Seen points" value={now.seen} max={max} />
        {showNew && <Bar name="New points" value={now.fresh} max={max} />}
      </div>
      <p className="min-h-20 text-[17px]" aria-live="polite">
        {showNew ? (
          <Rich>{degree === best ? say.good : degree < best ? say.simple : say.wild}</Rich>
        ) : (
          'The bar shows the error on points the model has seen. Find the smallest error, then test it on new points.'
        )}
      </p>
      <button onClick={() => setShowNew(!showNew)} className="min-h-13 rounded-pill bg-lift px-5 font-bold text-trail">
        {showNew ? 'Hide the new points' : 'Test on new points'}
      </button>
      <MadeUp />
    </div>
  )
}

export function Threshold({ visual }: Props<'threshold'>) {
  const [cut, setCut] = useState(0.5)
  const result = scores(visual.items, cut)
  const percent = (value: number | null) => (value === null ? '-' : `${Math.round(value * 100)}%`)
  const say = cut < 0.4 ? visual.say.low : cut > 0.65 ? visual.say.high : visual.say.middle

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        {(['accuracy', 'precision', 'recall'] as const).map((name) => (
          <div key={name} className="rounded-well bg-well px-1 pt-3 pb-2">
            <p className="font-mono text-[22px] font-bold tabular-nums">{percent(result[name])}</p>
            <p className="text-[15px] text-soft">{name}</p>
          </div>
        ))}
      </div>
      <label className="text-[17px] font-bold">
        Say {visual.yes} from {cut.toFixed(2)}
        <input type="range" min={0.05} max={0.95} step={0.05} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
      </label>
      <p className="min-h-20 text-[17px]" aria-live="polite">
        <Rich>{say}</Rich>
      </p>
      <ul className="flex flex-col gap-1">
        {visual.items.toSorted((a, b) => b.score - a.score).map((item) => {
          const saidYes = item.score >= cut
          const right = saidYes === item.isYes
          return (
            <li key={item.text} className={`flex min-h-10 items-center gap-3 rounded-chip px-3 text-[16px] ${saidYes ? 'bg-lift' : 'bg-well'}`}>
              <span className="font-mono text-[15px] tabular-nums">{item.score.toFixed(2)}</span>
              <span className="flex-1 leading-tight">{item.text}</span>
              <span className={`text-[15px] font-semibold ${right ? 'text-good' : 'text-bad'}`}>
                {right ? 'right' : saidYes ? 'false alarm' : 'missed'}
              </span>
            </li>
          )
        })}
      </ul>
      <MadeUp />
    </div>
  )
}
