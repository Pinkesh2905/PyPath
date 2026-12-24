/** The small maths behind the AI visuals. It is real maths on small made-up data, so nothing on screen is faked. */
export type Point = readonly [x: number, y: number]

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

/** Mean squared error of the model y = w * x. */
export const lineError = (w: number, points: readonly Point[]) => mean(points.map(([x, y]) => (w * x - y) ** 2))

/** One step of gradient descent for y = w * x: move w a little, in the direction that lowers the error. */
export const trainStep = (w: number, points: readonly Point[], rate: number) =>
  w - rate * mean(points.map(([x, y]) => 2 * (w * x - y) * x))

/** Least-squares curve of a given degree. Returns a function you can call with any x. */
export function fitCurve(points: readonly Point[], degree: number): (x: number) => number {
  const xs = points.map(([x]) => x)
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2
  const half = (Math.max(...xs) - Math.min(...xs)) / 2 || 1
  // Work on x between -1 and 1, so high powers stay accurate.
  const powers = (x: number) => Array.from({ length: degree + 1 }, (_, k) => ((x - middle) / half) ** k)
  const rows = points.map(([x]) => powers(x))
  const n = degree + 1
  const m = Array.from({ length: n }, (_, i) => [
    ...Array.from({ length: n }, (_, j) => rows.reduce((sum, row) => sum + row[i]! * row[j]!, 0)),
    rows.reduce((sum, row, k) => sum + row[i]! * points[k]![1], 0),
  ])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r
    ;[m[col], m[pivot]] = [m[pivot]!, m[col]!]
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = m[r]![col]! / m[col]![col]!
      for (let c = col; c <= n; c++) m[r]![c]! -= factor * m[col]![c]!
    }
  }
  const weights = m.map((row, i) => row[n]! / row[i]!)
  return (x) => powers(x).reduce((sum, p, k) => sum + p * weights[k]!, 0)
}

export const curveError = (curve: (x: number) => number, points: readonly Point[]) =>
  mean(points.map(([x, y]) => (curve(x) - y) ** 2))

/** Count the four results of a yes/no model, then the three famous scores. Null means "cannot divide by zero". */
export function scores(items: readonly { score: number; isYes: boolean }[], cut: number) {
  const count = (saidYes: boolean, isYes: boolean) =>
    items.filter((item) => item.score >= cut === saidYes && item.isYes === isYes).length
  const [tp, fp, fn, tn] = [count(true, true), count(true, false), count(false, true), count(false, false)]
  return {
    tp,
    fp,
    fn,
    tn,
    accuracy: (tp + tn) / items.length,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
  }
}
