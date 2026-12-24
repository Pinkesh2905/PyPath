import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import type { MemoryObject } from '../content/schema'

const MUTABLE = new Set(['list', 'dict', 'set'])
export const isMutable = (type: string) => MUTABLE.has(type)

export const settle = { type: 'spring', bounce: 0, duration: 0.45 } as const

/** How a name tag looks. */
export const tagLook =
  'name-tag flex h-9 min-w-13 items-center justify-center bg-trail pr-3 pl-6 font-mono text-[17px] font-bold text-trail-ink'

/** A name tag that glides to its new object. `group` keeps tags in different visuals apart. */
export function NameTag({ name, group }: { name: string; group: string }) {
  return (
    <motion.span layoutId={`${group}-${name}`} transition={settle} className={tagLook}>
      {name}
    </motion.span>
  )
}

/** A Python object. Clay can change, stone cannot. */
export function ObjectBlock({
  object,
  tags,
  faded = false,
}: {
  object: Pick<MemoryObject, 'type' | 'value'>
  tags: ReactNode
  faded?: boolean
}) {
  return (
    <div
      className={`${isMutable(object.type) ? 'clay' : 'stone'} flex min-h-18 items-center gap-2 py-2.5 pr-3 pl-5 text-object-ink transition-opacity duration-300 ${faded ? 'opacity-55' : ''}`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-tight font-semibold">{object.type}</p>
        <p className="font-mono text-[19px] leading-snug font-bold break-words">{object.value}</p>
      </div>
      {tags}
    </div>
  )
}
