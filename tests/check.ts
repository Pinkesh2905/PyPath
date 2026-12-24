import { expect } from 'vitest'
import type { Exercise } from '../src/content/schema.ts'

const correctText = (options: { text: string; correct: boolean }[]) => options.find((o) => o.correct)!.text

function permutations(n: number): number[][] {
  if (n === 0) return [[]]
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]))
}

/** Runs code (for Django: opens an address) and returns what came out, or null if it failed. */
export type Runner = (code: string, request?: string) => string | null

/** Runs every option and every order of an exercise. Only the right answer may give the right output. */
export function checkExercise(exercise: Exercise, run: Runner) {
  const request = 'request' in exercise ? exercise.request : undefined
  const prints = (code: string, expected: string) => run(code, request) === expected
  switch (exercise.type) {
    case 'multiple-choice':
      return
    case 'guess-output':
      expect(run(exercise.code, request)).toBe(correctText(exercise.options))
      return
    case 'fill-blank':
      for (const option of exercise.options) {
        const code = exercise.code.replace('___', () => option.text)
        expect(prints(code, exercise.expectedOutput), `option: ${option.text}`).toBe(option.correct)
      }
      return
    case 'fix-bug': {
      const lines = exercise.code.split('\n')
      expect(exercise.brokenLine).toBeLessThanOrEqual(lines.length)
      expect(prints(exercise.code, exercise.expectedOutput), 'the code with the bug').toBe(false)
      for (const option of exercise.options) {
        const code = lines.with(exercise.brokenLine - 1, option.text).join('\n')
        expect(prints(code, exercise.expectedOutput), `option: ${option.text}`).toBe(option.correct)
      }
      return
    }
    case 'arrange-lines': {
      const { lines, shuffled, alsoCorrect = [], expectedOutput } = exercise
      const text = (order: number[]) => order.map((i) => lines[i]!.text).join('\n')
      const natural = lines.map((_, i) => i)
      expect([...shuffled].sort()).toEqual(natural)
      const accepted = new Set([natural, ...alsoCorrect].map(text))
      expect(accepted.has(text(shuffled)), 'the first order shown must be wrong').toBe(false)
      for (const order of permutations(lines.length)) {
        expect(prints(text(order), expectedOutput), text(order)).toBe(accepted.has(text(order)))
      }
    }
  }
}
