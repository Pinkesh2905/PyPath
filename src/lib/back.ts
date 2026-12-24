import { useEffect, useRef } from 'react'

/** Things that are open on top of a screen. The phone's back button closes the last one first. */
const open: (() => void)[] = []

export function useBack(close: () => void) {
  const latest = useRef(close)
  useEffect(() => void (latest.current = close))
  useEffect(() => {
    const run = () => latest.current()
    open.push(run)
    return () => void open.splice(open.indexOf(run), 1)
  }, [])
}

/** Returns false when nothing is open on top. */
export function closeTop() {
  open.at(-1)?.()
  return open.length > 0
}
