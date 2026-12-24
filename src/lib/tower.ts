type Item = { t: string; sub?: string | undefined; bars?: number[] | undefined }

const GAP = 7
/** Wide enough for its longest text (13px mono letters are 7.9 wide). */
export const widthOf = ({ t, sub = '', bars = [] }: Item) => Math.max(30, bars.length * 11 + 8, t.length * 7.9 + 12, sub.length * 7.9 - 1)
export const rowWidth = (items: readonly Item[]) => items.reduce((sum, item) => sum + widthOf(item) + GAP, -GAP)

/** The blocks of one floor side by side, with 0 in the middle. */
export function placesOf(items: readonly Item[]) {
  let left = -rowWidth(items) / 2
  return items.map((item) => {
    const w = widthOf(item)
    const x = left + w / 2
    left += w + GAP
    return { x, w }
  })
}
