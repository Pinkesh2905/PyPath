import type { Module } from '../content/paths'
import type { Goal } from './game'

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** What the big button says. */
export function goalText(goal: Goal, modules: Module[]) {
  if (goal.kind === 'checkpoint') return { action: 'Take the checkpoint', title: modules.find((m) => m.id === goal.moduleId)!.name }
  const title = modules.flatMap((m) => m.lessons).find((l) => l.id === goal.lessonId)!.title
  return { action: { continue: 'Continue', start: 'Start next lesson', stars: 'Get more stars', again: 'Walk it again' }[goal.why], title }
}
