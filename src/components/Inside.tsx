import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Lesson } from '../content/schema'
import { sparks } from '../lib/motion'
import { placesOf } from '../lib/tower'
import { Back } from './icons'
import { Rich } from './Rich'

type Scene = NonNullable<Lesson['inside']>
type Floor = Scene['floors'][number]

const WIDE = 300
const DEEP = 92
const GAP = 104
const BLOCK = 26
const LOW = 26

const heightOf = (item: Floor['items'][number]) => LOW + (item.v ?? 0) * 40
const sizes = (w: number, h: number, d: number) => ({ '--w': `${w}px`, '--h': `${h}px`, '--d': `${d}px` }) as CSSProperties

/** One solid block: a front, two sides and a top. */
function Block({ w, h, d, children }: { w: number; h: number; d: number; children?: string }) {
  return (
    <span className="block3d" style={sizes(w, h, d)}>
      <i className="top3d" />
      <i className="left3d" />
      <i className="right3d" />
      <b className="front3d">{children}</b>
    </span>
  )
}

function FloorView({ floor, below, level, at }: { floor: Floor; below?: Floor; level: number; at: number }) {
  const places = placesOf(floor.items)
  const from = below ? placesOf(below.items) : []
  const now = level === at
  return (
    <div className="solid absolute top-0 left-0" style={{ transform: `translateY(${-level * GAP}px)` }}>
      <div className={`plate3d ${now ? 'bg-lift' : 'bg-page'}`} style={{ width: WIDE + 16, height: DEEP, left: -(WIDE + 16) / 2, top: -DEEP / 2 }} />
      {below && (
        <svg width={WIDE} height={GAP} className="absolute top-0 overflow-visible" style={{ left: -WIDE / 2 }} aria-hidden="true">
          {floor.items.flatMap((item, i) =>
            (item.from ?? []).map((k, n) => {
              const d = `M${from[k]!.x + WIDE / 2} ${GAP - heightOf(below.items[k]!)}L${places[i]!.x + WIDE / 2} 0`
              return (
                <g key={`${i}-${k}`}>
                  <path d={d} stroke={now && item.on ? 'var(--color-trail)' : 'var(--color-line)'} strokeWidth={now ? 1.6 : 1} strokeOpacity={now ? 0.75 : 0.4} />
                  {now && <path d={d} pathLength={100} className="signal signal-climb" style={{ animationDelay: `${n * 70}ms` }} />}
                </g>
              )
            }),
          )}
        </svg>
      )}
      {floor.items.map((item, i) => {
        const h = heightOf(item)
        return (
          <div key={i} className={`solid grow3d absolute top-0 ${item.on ? 'is-on' : ''} ${now ? '' : 'is-past'}`} style={{ left: places[i]!.x, animationDelay: `${320 + i * 60}ms` }}>
            <Block w={places[i]!.w} h={h} d={BLOCK}>{item.t}</Block>
            {item.bars?.map((bar, b, all) => (
              <span key={b} className="solid bar3d absolute" style={{ left: (b - (all.length - 1) / 2) * 11, top: -h }}>
                <Block w={8} h={3 + bar * 34} d={8} />
              </span>
            ))}
            {item.sub && level >= at - 1 && <span className="sub3d" style={{ top: -h - 31 - (item.bars ? Math.max(...item.bars) * 34 : 0) }}>{item.sub}</span>}
          </div>
        )
      })}
    </div>
  )
}

/**
 * What happens in the backend, as a tower that you can turn. Each floor is one real step.
 * Built with CSS 3D, so the words stay sharp and nothing extra has to load.
 */
export function Inside({ scene }: { scene: Scene }) {
  const [at, setAt] = useState(0)
  /** Set by the finger. Without it, the camera swings a little at every step, so the depth is easy to see. */
  const [turned, setTurned] = useState<number | null>(null)
  const grab = useRef<{ x: number; turn: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const turn = turned ?? (at % 2 ? 24 : -24)
  const floor = scene.floors[at]!
  const last = at === scene.floors.length - 1

  useEffect(() => {
    const watch = new ResizeObserver(([box]) => box && setScale(Math.min(1.3, box.contentRect.width / 322)))
    watch.observe(stage.current!)
    return () => watch.disconnect()
  }, [])

  function go(to: number, button?: HTMLElement) {
    setTurned(null)
    setAt(to)
    if (to === scene.floors.length - 1) sparks(button, 10)
  }

  return (
    <>
      <h2 className="text-[23px] leading-tight font-extrabold tracking-[-0.015em]">{floor.name}</h2>
      <div
        ref={stage}
        role="img"
        aria-label={floor.items.map((i) => [i.t, i.sub].filter(Boolean).join(' ')).filter(Boolean).join(', ') || floor.name}
        className="stage3d relative -mx-2 -mt-2 min-h-60 flex-1 overflow-hidden rounded-well bg-well"
        onPointerDown={(e) => {
          grab.current = { x: e.clientX, turn }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => grab.current && setTurned(Math.max(-62, Math.min(62, grab.current.turn + (e.clientX - grab.current.x) * 0.45)))}
        onPointerUp={() => (grab.current = null)}
        onPointerCancel={() => (grab.current = null)}
      >
        <div className="solid absolute top-[56%] left-1/2" style={{ transform: `scale(${scale}) rotateX(-19deg) rotateY(${turn}deg)`, transition: turned === null ? 'transform 800ms var(--ease-settle)' : 'none' }}>
          <div className="solid" style={{ transform: `translateY(${at * GAP}px)`, transition: 'transform 700ms var(--ease-settle)' }}>
            {scene.floors.map((f, level) => level <= at && level >= at - 2 && <FloorView key={level} floor={f} below={scene.floors[level - 1]} level={level} at={at} />)}
          </div>
        </div>
        <p className="absolute inset-x-3 top-2.5 flex justify-between text-[14px] font-semibold text-soft tabular-nums">
          Step {at + 1} of {scene.floors.length}
          <span aria-hidden="true">{turned === null && at === 0 && 'Drag to turn it'}</span>
        </p>
      </div>
      <p aria-live="polite" className="-mt-1 min-h-[4.2em] text-[18px] leading-[1.4]"><Rich>{floor.say}</Rich></p>
      <div className="flex gap-2">
        <button onClick={() => go(at - 1)} disabled={at === 0} aria-label="One step back" className="grid size-13 shrink-0 place-items-center rounded-pill bg-lift disabled:text-line"><Back size={22} /></button>
        <button onClick={(e) => go(last ? 0 : at + 1, e.currentTarget)} className="min-h-13 flex-1 rounded-pill bg-lift px-5 font-bold text-trail">
          {last ? 'Watch it again' : 'Next step'}
        </button>
      </div>
      <p className="-mt-1.5 -mb-4 text-[14px] leading-snug text-soft">{scene.note}</p>
    </>
  )
}
