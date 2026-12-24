import type { Lesson } from '../content/schema'
import { rankOf } from '../lib/game'
import { useBeat, useGlide } from '../lib/motion'
import { Pip } from './Pip'

const W = 320
const H = 92
const peaks: [number, number][] = [[0, 84], [38, 74], [66, 78], [112, 63], [138, 69], [182, 56], [208, 65], [262, 50], [288, 56], [320, 46]]
const far = 'M0 62L30 44L54 54L96 28L130 50L168 34L204 56L246 26L286 46L320 30V92H0Z'

/** Every path has its own landmark on the far hills. */
const landmarks: Record<Lesson['path'], string> = {
  'ai-basics': 'M226 40V28A12 12 0 01250 28V40ZM240 17L250 9L254 13L246 21Z', // observatory
  llms: 'M222 42L230 20L238 42ZM236 40L245 12L254 40ZM252 42L259 24L266 42Z', // pines
  rag: 'M224 42V26L240 14L256 26V42ZM248 18V10H253V22Z', // cabin
  agents: 'M232 42L238 14H244L250 42H245L243 32H239L237 42ZM234 8H248V13H234Z', // signal tower
  python: 'M218 42L236 16L254 42ZM246 42L258 24L270 42Z', // tents
  django: 'M234 42L238 20H246L250 42ZM241 19L226 6L229 3L243 15L256 4L259 7L245 21Z', // mill
}

/** Stars over the hills: x, y, size, and a delay so they do not blink together. */
const sky = [[22, 22, 1.1, 0], [58, 10, 0.8, 1.9], [88, 24, 0.7, 0.7], [121, 8, 1.2, 2.6], [150, 20, 0.7, 1.2], [177, 6, 0.9, 3.3], [205, 26, 0.8, 0.4], [275, 12, 1.1, 2.2], [301, 20, 0.8, 1.5]]

/** The way to the next rank, drawn as a mountain ridge. Pip walks on it. */
export function Ridge({ steps, path, from }: { steps: number; path?: Lesson['path']; from?: number }) {
  const shown = useGlide(steps, 'ridge', from ?? Math.max(0, steps - 60))
  const walking = shown < steps
  const foot = useBeat(walking, 170)
  const { next } = rankOf(steps)
  const { part } = rankOf(shown)
  const at = 16 + part * (W - 32)
  const i = Math.max(1, peaks.findIndex(([x]) => x >= at))
  const [[x0, y0], [x1, y1]] = [peaks[i - 1]!, peaks[i]!]
  const y = y0 + ((y1 - y0) * (at - x0)) / (x1 - x0)
  const line = (points: number[][]) => points.map(([px, py], k) => `${k ? 'L' : 'M'}${px} ${py}`).join('')
  return (
    <div className="relative" role="img" aria-label={next ? `${Math.round(part * 100)} percent of the way to ${next.name}` : 'Top rank reached'}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
        {path && (
          <>
            {sky.map(([x, y, r, wait]) => <circle key={x} cx={x} cy={y} r={r} fill="var(--color-ink)" className="twinkle" style={{ animationDelay: `${-wait!}s` }} />)}
            <path d={far} fill="var(--color-far)" />
            <path d={landmarks[path]} fill="var(--color-lift)" />
          </>
        )}
        <path d={`${line(peaks)}L${W} ${H}L0 ${H}Z`} fill="var(--color-page)" />
        <path d={line([...peaks.slice(0, i), [at, y]])} fill="none" stroke="var(--color-trail)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className="absolute -translate-x-1/2" style={{ left: `${(at / W) * 100}%`, bottom: `${((H - y) / H) * 100}%`, marginBottom: -3 }}>
        <Pip mood={foot % 2 ? 'step' : 'walk'} size={34} />
      </span>
    </div>
  )
}
