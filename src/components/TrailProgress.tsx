/** The trail at the top of a lesson: one marker per card, painted as you walk. */
export function TrailProgress({ count, at }: { count: number; at: number }) {
  const point = (i: number) => ({ x: 8 + (i * 224) / (count - 1), y: 12 + 6 * Math.sin((i * Math.PI) / 1.75) })
  const path = Array.from({ length: (count - 1) * 8 + 1 }, (_, i) => point(i / 8))
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join('')
  return (
    <svg viewBox="0 0 240 24" className="h-6 w-full" role="img" aria-label={`Card ${at + 1} of ${count}`}>
      <path d={path} fill="none" stroke="var(--color-line)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" />
      <path
        d={path}
        fill="none"
        stroke="var(--color-trail)"
        strokeWidth="3"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 2"
        strokeDashoffset={1 - at / (count - 1)}
        opacity={at === 0 ? 0 : 1}
        style={{ transition: 'stroke-dashoffset 320ms var(--ease-settle)' }}
      />
      {Array.from({ length: count }, (_, i) => {
        const { x, y } = point(i)
        return <circle key={i} cx={x} cy={y} r={i === at ? 6 : 3.5} fill={i <= at ? 'var(--color-trail)' : 'var(--color-line)'} />
      })}
    </svg>
  )
}
