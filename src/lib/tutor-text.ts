import type { Lesson } from '../content/schema'
import { exerciseOn, type Card } from './cards.ts'

/** The words that go to the model, and the words that come back. No phone code here, so tests can run all of it. */

/** `by` is the model that wrote the answer. */
export type Message = { role: 'user' | 'assistant'; text: string; by?: string }

const LIGHTNING = { id: 'nvidia/nemotron-3.5-lightning-30b-a3b', name: 'Nemotron 3.5 Lightning' }
const SUPER = { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b', name: 'Nemotron 3.5 Super' }
const ULTRA = { id: 'nvidia/nemotron-3-ultra-550b-a55b', name: 'Nemotron 3 Ultra' }

/**
 * Each choice has a list. NVIDIA can answer 404 for one model and one key, even when the model is on its website
 * (it happened with Ultra on 24 December 2026). Then the next model in the list answers.
 */
export const MODELS = {
  fast: { name: 'Fast', list: [LIGHTNING, SUPER] },
  smart: { name: 'Smarter', list: [ULTRA, SUPER, LIGHTNING] },
}
export type Model = keyof typeof MODELS

/** Asks the models one by one, until one is open for this key. Any other problem stops at once. */
export async function firstOpen<T>(model: Model, ask: (id: string, name: string) => Promise<T>, stopped = () => false): Promise<T> {
  for (const [i, { id, name }] of MODELS[model].list.entries()) {
    try {
      return await ask(id, name)
    } catch (error) {
      if (problemOf(error) !== 'NO_MODEL' || i === MODELS[model].list.length - 1 || stopped()) throw error
    }
  }
  throw new Error('No models')
}

export const QUESTION_MAX = 1200
/** Older messages are left out. The lesson itself always goes along. */
const REMEMBERED = 8

const RULES = `You are Pip, a kind tutor inside PyPath, a learning app.
The learner is a junior Python and Django developer. They prepare for junior AI engineer interviews.

How you write:
- Very simple English. Short sentences. At most 90 words, plus code when it helps.
- Use one real-life example when it makes the idea clearer.
- Plain text. Put short code in backticks. Put longer code, at most 12 lines, between \`\`\`python and \`\`\`.
- No headings, no tables, no links, no emojis.

How you teach:
- If you are not sure, say so. Never invent facts, versions, prices or results.
- For an exercise, give a hint first. Give the answer only when the learner asks for it a second time.
- When the learner gives an interview answer: say what was good, then what was missing, then show one better sentence.
- Stay with programming, AI and job interviews. For anything else, say kindly that you only help with these.`

/** What is on the card that the learner looks at now. */
export function cardFacts(lesson: Lesson, card: Card): string {
  const exercise = lesson.exercises[exerciseOn(card)]
  if (exercise) {
    // Only what the learner can see. The right answer stays in the app, so the model cannot give it away by copying.
    const seen = [
      `The learner is on this exercise: ${exercise.question}`,
      'code' in exercise && exercise.code && `Code:\n${exercise.code}`,
      'options' in exercise && `Choices:\n${exercise.options.map((o) => o.text).join('\n')}`,
      'lines' in exercise && `Lines to put in order (mixed up now):\n${exercise.shuffled.map((i) => exercise.lines[i]!.text).join('\n')}`,
    ]
    return seen.filter(Boolean).join('\n')
  }
  if (card === 'interview') return `The learner practises this interview question: ${lesson.interview.question}\nPoints of a good answer: ${lesson.interview.points.join('; ')}`
  if (card === 'work') return `The learner reads how teams use it: ${lesson.atWork.text}`
  if (card === 'code') return 'The learner looks at the example code.'
  if (card === 'inside' && lesson.inside) return `The learner looks at the inner steps: ${lesson.inside.floors.map((f) => `${f.name}: ${f.say}`).join(' ')}`
  if (card === 'visual') return `The learner uses an interactive picture: ${lesson.visual.prompt}`
  return `The learner reads this comparison: ${lesson.analogy.text}`
}

const lessonFacts = (lesson: Lesson) => `The lesson: ${lesson.title}
The idea: ${lesson.idea.text}
Example code:
${lesson.example.code}
It prints:
${lesson.example.expectedOutput}`

export function requestBody(modelId: string, lesson: Lesson, card: Card, chat: Message[]) {
  const recent = chat.filter((m) => m.text.trim()).slice(-REMEMBERED)
  while (recent[0]?.role === 'assistant') recent.shift() // A chat must begin with the learner.
  return JSON.stringify({
    model: modelId,
    messages: [
      { role: 'system', content: `${RULES}\n\n${lessonFacts(lesson)}\n\n${cardFacts(lesson, card)}` },
      ...recent.map((m) => ({ role: m.role, content: m.text })),
    ],
    temperature: 0.4,
    max_tokens: 700,
    stream: true,
    chat_template_kwargs: { enable_thinking: false },
  })
}

/** The smallest question. It only shows that the key works. */
export const testBody = (modelId: string) =>
  JSON.stringify({
    model: modelId,
    messages: [{ role: 'user', content: 'Say hi.' }],
    max_tokens: 5,
    stream: true,
    chat_template_kwargs: { enable_thinking: false },
  })

/** One line of the streamed answer. Gives the new words, or an empty text when the line has none. */
export function wordsIn(line: string): string {
  if (!line.startsWith('data:')) return ''
  const data = line.slice(5).trim()
  if (data === '[DONE]') return ''
  try {
    const words: unknown = JSON.parse(data)?.choices?.[0]?.delta?.content
    return typeof words === 'string' ? words : ''
  } catch {
    return ''
  }
}

const WORD = /\S+\s*/g
export const wordCount = (text: string) => text.match(WORD)?.length ?? 0
/** The first `count` words, with the spaces and new lines between them. */
export const firstWords = (text: string, count: number) => (text.match(WORD) ?? []).slice(0, count).join('')

export type Block = { kind: 'text' | 'code'; text: string }

/** Splits an answer into text and code. Works while the answer is still coming, when the last ``` is missing. */
export function blocksOf(answer: string): Block[] {
  return answer
    .split('```')
    .map((part, i): Block =>
      i % 2
        ? { kind: 'code', text: part.replace(/^[a-z]*\n/i, '').trimEnd() }
        : {
            kind: 'text',
            text: part
              .replace(/\*\*(.+?)\*\*/g, '$1')
              .replace(/\*\*(?=\S)/g, '') // Its partner has not come yet.
              .replace(/^#+\s*/gm, '')
              .replace(/^\s*[*-]\s+/gm, '• ')
              .replace(/\n{3,}/g, '\n\n')
              .trim(),
          },
    )
    .filter((block) => block.text)
}

export type Problem = 'NO_KEY' | 'BAD_KEY' | 'LIMIT' | 'NO_MODEL' | 'BUSY' | 'SLOW' | 'OFFLINE' | 'NOT_SAVED' | 'EMPTY' | 'FAILED'

export const PROBLEMS: Record<Problem, string> = {
  NO_KEY: 'There is no key on this phone.',
  BAD_KEY: 'NVIDIA did not accept this key. Copy it again, or make a new one.',
  LIMIT: 'You reached the NVIDIA limit for now. Wait a minute and try again. If it stays, check your credits at build.nvidia.com.',
  NO_MODEL: 'NVIDIA did not open its models for your key. This is on their side, not yours. Try again later.',
  BUSY: 'NVIDIA is busy. Try again in a minute.',
  SLOW: 'The answer took too long. Try again.',
  OFFLINE: 'No internet. The tutor needs it. Everything else in PyPath works without it.',
  NOT_SAVED: 'The phone could not save the key. Try again.',
  EMPTY: 'The model sent no answer. Try again.',
  FAILED: 'That did not work. Try again.',
}
export const problemOf = (error: unknown): Problem => {
  const code = (error as { code?: string } | null)?.code
  return code && code in PROBLEMS ? (code as Problem) : 'FAILED'
}
