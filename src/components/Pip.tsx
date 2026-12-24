import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import type { Lesson } from '../content/schema'

/**
 * Pip, the guide. A flat stick figure who wears headphones, drawn from the owner's own character.
 * He helps to teach: he shows the analogy, reacts to answers, asks the interview questions and stands on the trail.
 * Angles are in degrees from straight down. Plus is to the viewer's right.
 */
export type Mood = 'stand' | 'wave' | 'show' | 'think' | 'cheer' | 'oops' | 'walk' | 'step' | 'listen'
type Prop = NonNullable<Lesson['analogy']['prop']>

type Pose = {
  left: [number, number]
  right: [number, number]
  legs: [number, number, number, number]
  look: [number, number]
  mouth: string
  /** How far the eyebrows go up. */
  brow: number
  lean: number
}

const smile = 'M50 45Q60 54 71 44'
const POSES: Record<Mood, Pose> = {
  stand: { left: [-24, -10], right: [24, 10], legs: [-21, -12, 21, 12], look: [0, 0], mouth: smile, brow: 0, lean: 0 },
  wave: { left: [-24, -10], right: [96, 134], legs: [-21, -12, 21, 12], look: [1, 0], mouth: smile, brow: 2, lean: 3 },
  show: { left: [-34, 20], right: [62, 112], legs: [-21, -12, 21, 12], look: [2.5, 1.5], mouth: smile, brow: 1, lean: 2 },
  think: { left: [-30, 58], right: [52, 208], legs: [-19, -10, 21, 12], look: [2, -3], mouth: 'M54 47Q60 48 67 45', brow: 2, lean: -3 },
  cheer: { left: [-106, -132], right: [106, 132], legs: [-32, -10, 32, 10], look: [0, -1], mouth: 'M50 43Q60 61 71 43Q60 47 50 43', brow: 3, lean: 0 },
  oops: { left: [-46, -112], right: [46, 112], legs: [-19, -12, 19, 12], look: [0, 1.5], mouth: 'M53 48Q60 44 68 48', brow: 1, lean: 4 },
  walk: { left: [28, 62], right: [-30, 8], legs: [-30, -34, 30, -4], look: [2.5, 0], mouth: smile, brow: 0, lean: 5 },
  /** The other foot in front. Swap with `walk` to make him walk. */
  step: { left: [-30, 8], right: [28, 62], legs: [8, -26, -6, -30], look: [2.5, 0], mouth: smile, brow: 0, lean: 5 },
  listen: { left: [-34, 34], right: [34, -34], legs: [-19, -10, 19, 10], look: [0, 0.5], mouth: 'M53 46Q60 51 68 45', brow: 1, lean: -2 },
}

const step = ([x, y]: readonly [number, number], angle: number, length: number) =>
  [x + Math.sin((angle * Math.PI) / 180) * length, y + Math.cos((angle * Math.PI) / 180) * length] as const
const limb = (from: readonly [number, number], [a, b]: readonly [number, number], length: number) => {
  const joint = step(from, a, length)
  return { joint, end: step(joint, b, length) }
}
const line = (...points: (readonly [number, number])[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

const spring = { type: 'spring', stiffness: 260, damping: 18 } as const

/** Things Pip holds up. Each is drawn around 0,0. */
const props: Record<Prop, (body: string, mark: string) => ReactNode> = {
  book: (b, m) => <><path d="M-15-10H15V11H-15Z" fill={b} /><path d="M0-10V11M-10-4H-4M-10 1H-4M4-4H10M4 1H10" stroke={m} strokeWidth="2" /></>,
  phone: (b, m) => <><rect x="-9" y="-15" width="18" height="30" rx="4" fill={b} /><path d="M-5-8H5M-5-3H5M-5 2H1" stroke={m} strokeWidth="2.2" /></>,
  box: (b, m) => <><path d="M-13-11H13V12H-13Z" fill={b} /><path d="M-13-3H13M0-11V-3" stroke={m} strokeWidth="2.5" /></>,
  map: (b, m) => <><path d="M-16-9L-5-13L5-9L16-13V9L5 13L-5 9L-16 13Z" fill={b} /><path d="M-10 5Q-3-6 3 1T11-6" stroke={m} strokeWidth="2.5" fill="none" strokeDasharray="1 4" /></>,
  scissors: (b, m) => <><path d="M-4 6L10-14M4 6L-10-14" stroke={b} strokeWidth="4" /><circle cx="-6" cy="10" r="5" fill={m} stroke={b} strokeWidth="3.5" /><circle cx="6" cy="10" r="5" fill={m} stroke={b} strokeWidth="3.5" /></>,
  letter: (b, m) => <><path d="M-15-10H15V11H-15Z" fill={b} /><path d="M-13-8L0 3L13-8" stroke={m} strokeWidth="2.5" fill="none" /></>,
  key: (b, m) => <><path d="M-2 0H15V7M9 0V6" stroke={b} strokeWidth="4.5" fill="none" /><circle cx="-8" cy="0" r="7" fill={m} stroke={b} strokeWidth="4.5" /></>,
  tool: (b) => <path d="M-10 12L3-3M1-12A8 8 0 1012-1L6-3L4-7Z" stroke={b} strokeWidth="5" fill={b} />,
  lens: (b, m) => <><circle cx="0" cy="-4" r="10" fill={m} stroke={b} strokeWidth="4" /><path d="M7 4L14 12" stroke={b} strokeWidth="5" /></>,
  dice: (b, m) => <><rect x="-12" y="-12" width="24" height="24" rx="5" fill={b} /><path d="M-5-5h.01M5 5h.01M0 0h.01M5-5h.01M-5 5h.01" stroke={m} strokeWidth="4.5" /></>,
}

type Props = {
  mood?: Mood
  /** Something to hold up. Best with the `show` mood. */
  prop?: Prop
  size?: number
  /** On the painted card his arms and legs are dark, like in the original drawing. */
  onTrail?: boolean
  /** His mouth moves. */
  talking?: boolean
}

export function Pip({ mood = 'stand', prop, size = 96, onTrail = false, talking = false }: Props) {
  const pose = POSES[mood]
  const limbs = onTrail ? 'var(--color-trail-ink)' : 'var(--color-soft)'
  const phones = onTrail ? 'var(--color-trail-ink)' : 'var(--color-trail)'
  const shoulder = [60 + pose.lean / 2, 75] as const
  const hip = [60, 108] as const
  const armL = limb(shoulder, pose.left, 25)
  const armR = limb(shoulder, pose.right, 25)
  const legL = limb(hip, [pose.legs[0], pose.legs[1]], 23)
  const legR = limb(hip, [pose.legs[2], pose.legs[3]], 23)
  const stroke = { fill: 'none', stroke: limbs, strokeWidth: 6.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const shoe = (at: readonly [number, number], side: 1 | -1) => (
    <motion.g initial={false} animate={{ x: at[0], y: at[1] }} transition={spring}>
      <g transform={`scale(${side} 1)`}>
        <path d="M-7-5Q0-8 6-5Q9 0 15 1Q20 2.5 19 8H-7Z" fill={phones} />
        <path d="M-6 8H18" stroke="var(--color-face)" strokeWidth="4.5" strokeLinecap="round" />
      </g>
    </motion.g>
  )
  return (
    <svg width={size} height={(size * 172) / 130} viewBox="-5 0 130 172" aria-hidden="true" className="shrink-0 overflow-visible">
      <motion.path initial={false} animate={{ d: line(legL.end, legL.joint, hip, legR.joint, legR.end) }} transition={spring} {...stroke} />
      {shoe(legL.end, mood === 'walk' || mood === 'step' ? 1 : -1)}
      {shoe(legR.end, 1)}
      <motion.path initial={false} animate={{ d: line(hip, shoulder, [60 + pose.lean, 58]) }} transition={spring} {...stroke} strokeWidth={8} />
      <motion.path initial={false} animate={{ d: line(armL.end, armL.joint, shoulder, armR.joint, armR.end) }} transition={spring} {...stroke} />
      {[armL.end, armR.end].map(([cx, cy], i) => <motion.circle key={i} initial={false} animate={{ cx, cy }} transition={spring} r="6" fill={limbs} />)}
      <motion.g initial={false} animate={{ x: pose.lean, rotate: pose.lean * 1.5 }} transition={spring}>
        <circle cx="60.5" cy="34" r="28" fill="var(--color-face)" stroke="var(--color-face-edge)" strokeWidth="2" />
        <path d="M31 33A29.5 30 0 0190 33" fill="none" stroke={phones} strokeWidth="5.5" strokeLinecap="round" />
        <rect x="24" y="25" width="12" height="23" rx="6" fill={phones} />
        <rect x="85" y="25" width="12" height="23" rx="6" fill={phones} />
        <g className="blink">
          {[50, 71].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="32" rx="7.5" ry="9.5" fill="#fff" stroke="var(--color-object-ink)" strokeWidth="1.5" />
              <motion.g initial={false} animate={{ x: pose.look[0], y: pose.look[1] }} transition={spring}>
                <circle cx={x} cy="33" r="5.4" fill="var(--color-object-ink)" />
                <circle cx={x + 1.8} cy="30.8" r="2" fill="#fff" />
              </motion.g>
            </g>
          ))}
        </g>
        <motion.path
          initial={false}
          animate={{ d: `M41 ${19 - pose.brow * 0.5}Q45 ${12 - pose.brow} 53 ${15 - pose.brow}M68 ${15 - pose.brow}Q76 ${12 - pose.brow} 80 ${19 - pose.brow * 0.5}` }}
          transition={spring}
          fill="none"
          stroke="var(--color-object-ink)"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        {mood === 'listen' && <path d="M16 28Q11 36 16 45M8 22Q0 36 8 51M105 28Q110 36 105 45M113 22Q121 36 113 51" className="hear" fill="none" stroke={phones} strokeWidth="3" strokeLinecap="round" />}
        {talking ? <ellipse cx="60.5" cy="48.5" rx="7" ry="5.5" className="talk" fill="var(--color-object-ink)" /> : <path d={pose.mouth} fill={mood === 'cheer' ? 'var(--color-object-ink)' : 'none'} stroke="var(--color-object-ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
      </motion.g>
      {prop && (
        <motion.g initial={{ opacity: 0, x: armR.end[0], y: armR.end[1] }} animate={{ opacity: 1, x: armR.end[0] + 6, y: armR.end[1] - 14 }} transition={spring} strokeLinecap="round" strokeLinejoin="round">
          {props[prop](onTrail ? 'var(--color-trail-ink)' : 'var(--color-trail)', onTrail ? 'var(--color-trail)' : 'var(--color-trail-ink)')}
        </motion.g>
      )}
    </svg>
  )
}

/** Only the head, for a button. */
export function PipFace({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={(size * 66) / 78} viewBox="21.5 0 78 66" aria-hidden="true" className="shrink-0">
      <circle cx="60.5" cy="35" r="28" fill="var(--color-face)" />
      <path d="M31 34A29.5 30 0 0190 34" fill="none" stroke="var(--color-trail)" strokeWidth="6" strokeLinecap="round" />
      <rect x="23" y="25" width="13" height="24" rx="6.5" fill="var(--color-trail)" />
      <rect x="85" y="25" width="13" height="24" rx="6.5" fill="var(--color-trail)" />
      <path d="M50 31v5M71 31v5" stroke="var(--color-object-ink)" strokeWidth="8" strokeLinecap="round" />
      <path d="M50 48Q60.5 56 71 48" fill="none" stroke="var(--color-object-ink)" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

/** Pip with a speech bubble. */
export function PipSays({ mood, size = 84, children }: { mood: Mood; size?: number; children: ReactNode }) {
  return (
    <div className="flex items-end gap-3">
      <Pip mood={mood} size={size} />
      <div className="relative mb-6 min-w-0 flex-1 rounded-well bg-lift px-4 py-3">
        <span className="absolute bottom-5 -left-1.5 size-3.5 rotate-45 rounded-[3px] bg-lift" />
        <div className="relative">{children}</div>
      </div>
    </div>
  )
}
