import { useBeat } from '../lib/motion'
import { plural } from '../lib/words'
import { Pip, type Mood } from './Pip'

export type Teaching = 'ready' | 'listening' | 'reading' | 'writing' | 'done' | 'happy' | 'stuck'

const LAYERS = [3, 5, 5, 3]
const spot = (layer: number, i: number) => ({ x: 12 + layer * 62, y: 46 + (i - (LAYERS[layer]! - 1) / 2) * 19 })
const wires = LAYERS.slice(1).flatMap((size, l) =>
  Array.from({ length: LAYERS[l]! }, (_, a) => Array.from({ length: size }, (_, b) => [spot(l, a), spot(l + 1, b)] as const)).flat(),
)
/** Ways through the network, one node in each layer. */
const ROUTES = [[0, 1, 3, 1], [2, 4, 2, 0], [1, 0, 1, 2], [0, 3, 4, 1], [2, 2, 0, 0], [1, 3, 2, 2], [0, 0, 3, 0]]
const draw = (route: number[]) => route.map((n, l) => `${l ? 'L' : 'M'}${spot(l, n).x} ${spot(l, n).y}`).join('')

const MOOD: Record<Teaching, Mood> = { ready: 'wave', listening: 'listen', reading: 'think', writing: 'show', done: 'stand', happy: 'cheer', stuck: 'oops' }

type Props = { state: Teaching; question: string; written: number }

/**
 * Pip teaches beside a drawing of a neural network. The drawing is simple, but what it shows is true: the words go in,
 * signals go through the layers, and the answer comes out piece by piece. The word counts are real.
 */
export function TutorStage({ state, question, written }: Props) {
  const words = question.split(/\s+/).filter(Boolean)
  const eating = useBeat(state === 'reading', 440)
  const word = words[eating % Math.max(1, words.length)]
  const say: Record<Teaching, string> = {
    ready: 'Ready to teach',
    listening: 'Listening',
    reading: `Reading your ${plural(words.length, 'word')}`,
    writing: `Writing word ${written}`,
    done: `Done in ${plural(written, 'word')}`,
    happy: 'Well done!',
    stuck: 'That did not work',
  }
  // While Pip writes, a new signal goes through for every few words.
  const pass = Math.floor(written / 4)
  const active = state === 'writing' ? [ROUTES[pass % ROUTES.length]!] : state === 'reading' ? ROUTES.slice(0, 5) : state === 'ready' || state === 'listening' ? [ROUTES[0]!] : []
  const lit = (layer: number, i: number) => state === 'happy' || (state === 'writing' && active[0]![layer] === i) || (state === 'reading' && layer === 0)

  return (
    <div className="relative flex shrink-0 items-end gap-2 border-b-2 border-lift pr-5 pl-4 [@media(max-height:520px)]:hidden">
      <Pip mood={MOOD[state]} size={88} talking={state === 'writing'} />
      <div className="relative min-w-0 flex-1 pb-3">
        <svg viewBox="0 0 210 92" className="block w-full overflow-visible" aria-hidden="true">
          <path d={wires.map(([a, b]) => `M${a.x} ${a.y}L${b.x} ${b.y}`).join('')} stroke="var(--color-lift)" strokeWidth="1" fill="none" />
          {active.map((route, i) => (
            <path
              key={state === 'writing' ? `w${pass}` : `${state}${i}`}
              d={draw(route)}
              pathLength={100}
              className={`signal signal-${state === 'writing' ? 'once' : state === 'reading' ? 'fast' : 'slow'}`}
              style={{ animationDelay: state === 'reading' ? `${i * -230}ms` : undefined }}
            />
          ))}
          {LAYERS.map((size, l) =>
            Array.from({ length: size }, (_, i) => (
              <circle key={`${l}-${i}`} cx={spot(l, i).x} cy={spot(l, i).y} r="5" fill={lit(l, i) ? 'var(--color-trail)' : 'var(--color-line)'} style={{ transition: 'fill 160ms linear' }} />
            )),
          )}
        </svg>
        {state === 'reading' && word && (
          <span key={eating} className="eaten absolute top-[36%] -left-1 max-w-24 truncate rounded-chip bg-trail px-2 py-0.5 font-mono text-[14px] font-semibold text-trail-ink" aria-hidden="true">
            {word}
          </span>
        )}
        <p className="mt-1.5 text-[15px] leading-none font-semibold text-soft tabular-nums" aria-hidden="true">{say[state]}</p>
        <p role="status" className="sr-only">{state === 'writing' ? 'Writing' : say[state]}</p>
      </div>
    </div>
  )
}
