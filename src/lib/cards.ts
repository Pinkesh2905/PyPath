import type { Lesson } from '../content/schema'

export type Card = 'analogy' | 'idea' | 'inside' | 'visual' | 'code' | 'exercise-1' | 'exercise-2' | 'exercise-3' | 'work' | 'interview'

/** The cards of a lesson, in order. Only some lessons have the 3D card "Look inside". */
export const cardsOf = (lesson: Lesson): Card[] => [
  'analogy',
  'idea',
  ...(lesson.inside ? (['inside'] as const) : []),
  'visual',
  'code',
  'exercise-1',
  'exercise-2',
  'exercise-3',
  'work',
  'interview',
]

/** 0, 1 or 2 on an exercise card, or -1. */
export const exerciseOn = (card: Card) => (card.startsWith('exercise-') ? Number(card.at(-1)) - 1 : -1)
