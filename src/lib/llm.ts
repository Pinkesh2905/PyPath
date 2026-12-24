/** The small algorithms behind the LLM and RAG visuals. Real algorithms, tiny data. */

/** Scores to chances. A low temperature makes the best score win more often. */
export function softmax(scores: readonly number[], temperature = 1) {
  const top = Math.max(...scores)
  const exps = scores.map((s) => Math.exp((s - top) / temperature))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / sum)
}

export function cosine(a: readonly number[], b: readonly number[]) {
  const dot = a.reduce((sum, x, i) => sum + x * b[i]!, 0)
  return dot / (Math.hypot(...a) * Math.hypot(...b))
}

/** Every stage of byte pair encoding: join the most common pair, again and again. First found wins a tie. */
export function mergeStages(words: readonly string[], merges: number) {
  let tokens = words.map((word) => [...word])
  const stages: { tokens: string[][]; joined: string | null }[] = [{ tokens, joined: null }]
  for (let i = 0; i < merges; i++) {
    const counts = new Map<string, number>()
    for (const word of tokens) for (let k = 0; k + 1 < word.length; k++) counts.set(`${word[k]} ${word[k + 1]}`, (counts.get(`${word[k]} ${word[k + 1]}`) ?? 0) + 1)
    const best = [...counts].reduce<[string, number] | null>((a, b) => (a && a[1] >= b[1] ? a : b), null)
    if (!best) break
    const [left, right] = best[0].split(' ')
    tokens = tokens.map((word) => {
      const out: string[] = []
      for (let k = 0; k < word.length; k++) {
        if (word[k] === left && word[k + 1] === right) out.push(word[k++]! + right)
        else out.push(word[k]!)
      }
      return out
    })
    stages.push({ tokens, joined: left! + right })
  }
  return stages
}

export function chunkWords(words: readonly string[], size: number, overlap: number) {
  const chunks: { from: number; to: number }[] = []
  for (let from = 0; ; from += size - overlap) {
    const to = Math.min(from + size, words.length)
    chunks.push({ from, to })
    if (to === words.length) return chunks
  }
}

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter((w) => w.length > 3)

/** A tiny keyword search: the chunk that shares the most words with the question. */
export function searchChunks(text: string, question: string, answer: string, size: number, overlap: number) {
  const words = text.split(' ')
  const wanted = new Set(plain(question))
  const chunks = chunkWords(words, size, overlap).map(({ from, to }) => {
    const body = words.slice(from, to).join(' ')
    return { from, to, body, score: new Set(plain(body).filter((w) => wanted.has(w))).size, whole: body.includes(answer) }
  })
  const found = chunks.reduce((a, b) => (b.score > a.score || (b.score === a.score && b.whole && !a.whole) ? b : a))
  // Four times more text than the answer needs: that is mostly noise.
  const state: 'cut' | 'good' | 'big' = !found.whole ? 'cut' : found.to - found.from > answer.split(' ').length * 4 ? 'big' : 'good'
  return { words, chunks, found, state }
}

/** Reciprocal rank fusion, with the usual k = 60. */
export function fuse(lists: readonly (readonly string[])[], k = 60) {
  const scores = new Map<string, number>()
  for (const list of lists) list.forEach((id, i) => scores.set(id, (scores.get(id) ?? 0) + 1 / (k + i + 1)))
  return [...scores].sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

export const monthlyCost = (calls: number, input: number, output: number, inPrice: number, outPrice: number) =>
  (calls * 30 * (input * inPrice + output * outPrice)) / 1_000_000
