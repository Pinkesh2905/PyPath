import { useEffect } from 'react'
import { addLearningTime } from './db'

const TICK = 5
/** Time to read a card or think. After this long without a touch, the clock waits. */
const AWAY_AFTER = 90_000

/** Counts minutes for the daily goal. Only while the app is open and in use. */
export function useLearningTime(active: boolean) {
  useEffect(() => {
    if (!active) return
    let lastTouch = Date.now()
    const touched = () => (lastTouch = Date.now())
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    events.forEach((name) => window.addEventListener(name, touched, { capture: true, passive: true }))
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() - lastTouch < AWAY_AFTER) void addLearningTime(TICK).catch(console.error)
    }, TICK * 1000)
    return () => {
      clearInterval(timer)
      events.forEach((name) => window.removeEventListener(name, touched, { capture: true }))
    }
  }, [active])
}
