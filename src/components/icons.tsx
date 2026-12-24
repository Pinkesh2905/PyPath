const icon = (path: string) =>
  function Icon({ size = 24 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
        <path d={path} />
      </svg>
    )
  }

export const Close = icon('M6 6l12 12M18 6L6 18')
export const Back = icon('M14.5 5.5L8 12l6.5 6.5')
export const Next = icon('M9.5 5.5L16 12l-6.5 6.5')
export const Check = icon('M5 12.5l4.5 4.5L19 7.5')
export const Play = icon('M8 5.5v13l10.5-6.5z')
export const Grip = icon('M5 9h14M5 15h14')
export const Flag = icon('M6 21V4m0 1h12l-3 4 3 4H6')
export const Signpost = icon('M12 3v18M12 5h7l2 2.5L19 10h-7M12 11H5l-2 2.5L5 16h7')
export const Sun = icon('M12 8a4 4 0 100 8 4 4 0 000-8M12 2.5V4M12 20v1.5M4 12H2.5M21.5 12H20M5.6 5.6l1 1M17.4 17.4l1 1M5.6 18.4l1-1M17.4 6.6l1-1')
export const Case = icon('M4 8h16v11H4zM9 8V5h6v3M4 13h16')
export const Send = icon('M12 19V5M5.5 11.5L12 5l6.5 6.5')
export const Stop = icon('M7 7h10v10H7z')
export const Return = icon('M4 10h11a5 5 0 010 10H9M4 10l5-5M4 10l5 5')

export function Star({ size = 24, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4-5.7-3.2-5.7 3.2 1.2-6.4L2.8 9.5l6.4-.8z"
        fill={filled ? 'var(--color-trail)' : 'none'}
        stroke={filled ? 'var(--color-trail)' : 'var(--color-line)'}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** A camp lantern. Lit: it has a flame. Out: it is empty, so it does not depend on colour alone. */
export function Lantern({ lit, size = 28 }: { lit: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={lit ? 'var(--color-trail)' : 'var(--color-line)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M9 6a3 3 0 016 0M7 6.5h10M8 6.5L6.8 18h10.4L16 6.5M6 21h12M7 18v3m10-3v3" />
      {lit && <path d="M12 9.5c1.6 1.9 2.2 2.8 2.2 4a2.2 2.2 0 01-4.4 0c0-1.2.6-2.1 2.2-4z" fill="var(--color-trail)" stroke="none" />}
    </svg>
  )
}
