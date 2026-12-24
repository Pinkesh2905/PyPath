import { animate } from 'motion/react'
import { useEffect, useState } from 'react'

/** True when the phone is set to show less motion. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SETTLE = 'cubic-bezier(0.2, 0.9, 0.25, 1)'

function mark(x: number, y: number, size: number, css: string) {
  const el = document.createElement('span')
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = `position:fixed;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;border-radius:999px;pointer-events:none;z-index:30;${css}`
  document.body.append(el)
  return el
}

/** Sparks that fly out of something good. */
export function sparks(from: Element | null | undefined, count = 14) {
  if (!from || calm()) return
  const box = from.getBoundingClientRect()
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4
    const far = 46 + Math.random() * 62
    const size = 4 + Math.random() * 5
    const el = mark(x, y, size, `background:var(--color-${i % 3 ? 'trail' : 'face'})`)
    const [dx, dy] = [Math.cos(angle) * far, Math.sin(angle) * far]
    el.animate(
      [
        { transform: 'translate(0,0) scale(0.4)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx * 1.12}px,${dy * 1.12 + 26}px) scale(0.2)`, opacity: 0 },
      ],
      { duration: 620 + Math.random() * 260, easing: SETTLE },
    ).onfinish = () => el.remove()
  }
}

/** A ring that opens where the finger lands on a button. */
export function startTouchRings() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (calm() || !(e.target instanceof Element) || !e.target.closest('button:not(:disabled)')) return
      const el = mark(e.clientX, e.clientY, 72, 'border:2px solid var(--color-face)')
      el.animate([{ transform: 'scale(0.25)', opacity: 0.7 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 420, easing: SETTLE }).onfinish = () => el.remove()
    },
    { passive: true },
  )
}

const seen = new Map<string, number>()
/** A number that glides from the value it had when it was last on screen. */
export function useGlide(to: number, name: string, first = 0) {
  const [value, setValue] = useState(() => (calm() ? to : (seen.get(name) ?? first)))
  useEffect(() => {
    seen.set(name, to)
    if (calm()) return setValue(to)
    const run = animate(value, to, { duration: 1.2, ease: [0.3, 0.1, 0.2, 1], onUpdate: setValue })
    return () => run.stop()
    // Only a new target starts a new glide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, name])
  return value
}

/** Counts up while `on`. Used to swap small pictures, like a step while Pip walks. */
export function useBeat(on: boolean, ms: number) {
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    if (!on || calm()) return
    const timer = setInterval(() => setBeat((b) => b + 1), ms)
    return () => clearInterval(timer)
  }, [on, ms])
  return beat
}
