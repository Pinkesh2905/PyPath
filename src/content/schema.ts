import { z } from 'zod'

/**
 * The strict shape of a lesson file. Unknown keys are errors.
 * After a change here, run `.\pypath.ps1 schema` to refresh content/lesson.schema.json.
 */

export const countWords = (text: string) => text.trim().split(/\s+/).length
export const countSentences = (text: string) => (text.match(/[.!?](?=\s|$)/g) ?? []).length

const text = (maxWords: number) =>
  z.string().trim().min(1).refine((v) => countWords(v) <= maxWords, `Too long: use at most ${maxWords} words`)

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and dashes')
const code = z.string().min(1).refine((v) => v.split('\n').length <= 14, 'Keep code to 14 lines or fewer')
const output = z.string()
/**
 * For Django code. The address to open, like "/books/5/". The code is then a tiny one-file site called `mysite`
 * (common imports are hidden), and the output is what it printed, then the status and the page:
 * "200 Hello", or "404 Not Found" when the status is not 200. The tests get it from real Django.
 */
const request = z.string().regex(/^\/\S*$/).optional()

/** One tappable answer. `why` is shown after the tap, right or wrong. */
const option = z.strictObject({ text: z.string().min(1), correct: z.boolean(), why: text(45) })
const options = z
  .array(option)
  .min(2)
  .max(4)
  .refine((list) => list.filter((o) => o.correct).length === 1, 'Exactly one option must be correct')

/* ---------- Card 3: interactive visuals ---------- */

const memoryObject = z.strictObject({
  id,
  type: z.enum(['int', 'float', 'str', 'bool', 'tuple', 'list', 'dict', 'set', 'NoneType']),
  /** Exactly what Python's repr() prints. */
  value: z.string().min(1),
})

/** Step through lines and watch which name tag hangs on which object. */
const memorySteps = z.strictObject({
  kind: z.literal('memory-steps'),
  prompt: text(20),
  steps: z
    .array(
      z.strictObject({
        code: z.string().min(1),
        names: z.record(z.string(), id),
        objects: z.array(memoryObject).min(1).max(3),
        say: text(25),
      }),
    )
    .min(2)
    .max(6),
})

/** Pick a value, tap to change it, see if the same object changed or a new one was made. */
const changeIt = z.strictObject({
  kind: z.literal('change-it'),
  prompt: text(20),
  items: z
    .array(
      z.strictObject({
        id,
        type: memoryObject.shape.type,
        name: z.string().regex(/^[a-z_]+$/),
        before: z.string().min(1),
        action: z.string().min(1),
        after: z.string().min(1),
        sameObject: z.boolean(),
        say: text(30),
      }),
    )
    .min(2)
    .max(5),
})

/** Drag two name tags onto objects and compare `==` with `is`. */
const sameOrEqual = z.strictObject({
  kind: z.literal('same-or-equal'),
  prompt: text(20),
  objects: z.array(memoryObject).length(3),
  start: z.strictObject({ a: id, b: id }),
  say: z.strictObject({ sameObject: text(25), equalOnly: text(25), different: text(25) }),
})

/** Walk something through stops, one tap at a time. `depth` draws layers inside layers. */
const journey = z.strictObject({
  kind: z.literal('journey'),
  prompt: text(20),
  button: text(4),
  /** What is simulated here. Without it, the app says that Django does not run on the phone. */
  note: text(16).optional(),
  stops: z
    .array(
      z.strictObject({
        name: text(5),
        carries: text(6),
        depth: z.int().min(0).max(3),
        say: text(28),
      }),
    )
    .min(3)
    .max(8),
})

/** A guessing game: which URL pattern answers this address? */
const urlMatch = z.strictObject({
  kind: z.literal('url-match'),
  prompt: text(20),
  patterns: z.array(z.strictObject({ route: z.string(), view: z.string().regex(/^[a-z_]+$/) })).min(2).max(4),
  tries: z
    .array(
      z.strictObject({
        url: z.string().startsWith('/'),
        /** Position in `patterns`, or null when nothing matches. */
        match: z.int().min(0).nullable(),
        /** What the view gets, written like Python: id=5 */
        gets: z.string().nullable(),
        say: text(30),
      }),
    )
    .min(3)
    .max(5),
})

/** A sorting game: put each card in the right bin. */
const sortBins = z.strictObject({
  kind: z.literal('sort-bins'),
  prompt: text(20),
  bins: z.array(z.strictObject({ id, name: text(4) })).min(2).max(3),
  items: z.array(z.strictObject({ text: text(14), bin: id, why: text(28) })).min(4).max(7),
})

const point = z.tuple([z.number(), z.number()])

/** Train a tiny model (y = w * x) step by step, then use it. */
const trainLine = z.strictObject({
  kind: z.literal('train-line'),
  prompt: text(20),
  xName: text(3),
  yName: text(3),
  points: z.array(point).min(3).max(8),
  rate: z.number().positive(),
  steps: z.int().min(4).max(12),
  say: z.strictObject({ start: text(25), training: text(25), ready: text(30) }),
})

/** Slide from a simple curve to a wild one and compare the two errors. */
const fitCurve = z.strictObject({
  kind: z.literal('fit-curve'),
  prompt: text(20),
  train: z.array(point).min(5).max(9),
  test: z.array(point).min(4).max(9),
  maxDegree: z.int().min(3).max(7),
  /** The degree with the lowest error on new points. A test proves it. */
  best: z.int().min(1),
  say: z.strictObject({ simple: text(25), good: text(25), wild: text(30) }),
})

/** Move the cut-off of a yes/no model and watch accuracy, precision and recall. */
const threshold = z.strictObject({
  kind: z.literal('threshold'),
  prompt: text(20),
  yes: text(3),
  items: z.array(z.strictObject({ text: text(6), score: z.number().min(0).max(1), isYes: z.boolean() })).min(6).max(10),
  say: z.strictObject({ low: text(28), middle: text(28), high: text(28) }),
})

/** You are the model: pick the next token, again and again. The chances are made up. */
const nextToken = z.strictObject({
  kind: z.literal('next-token'),
  prompt: text(20),
  start: text(8),
  steps: z
    .array(z.array(z.strictObject({ text: text(3), chance: z.int().min(1).max(99) })).length(3))
    .min(3)
    .max(6),
  say: text(35),
})

/** Watch letters join into tokens. This is real byte pair encoding on a tiny text. */
const mergeTokens = z.strictObject({
  kind: z.literal('merge-tokens'),
  prompt: text(20),
  words: z.array(z.string().regex(/^[a-z]+$/)).min(4).max(9),
  merges: z.int().min(3).max(12),
  say: z.strictObject({ start: text(28), middle: text(28), end: text(30) }),
})

const unit = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)])

/** Texts as arrows on a flat map. Ask, and see which ones point the same way. */
const meaningMap = z.strictObject({
  kind: z.literal('meaning-map'),
  prompt: text(20),
  points: z.array(z.strictObject({ text: text(4), at: unit })).min(5).max(9),
  /** `best` is the closest point. A test proves it. */
  queries: z.array(z.strictObject({ text: text(6), at: unit, best: text(4), say: text(28) })).min(2).max(4),
  top: z.int().min(1).max(3),
})

/** Tap a word and see how much it looks at every other word. The weights are made up. */
const attention = z.strictObject({
  kind: z.literal('attention'),
  prompt: text(20),
  words: z.array(z.string().min(1)).min(5).max(12),
  looks: z.array(z.strictObject({ from: z.int().min(0), weights: z.array(z.number().min(0).max(1)), say: text(30) })).min(2).max(4),
})

/** Slide the temperature and draw words. */
const temperature = z.strictObject({
  kind: z.literal('temperature'),
  prompt: text(20),
  start: text(8),
  options: z.array(z.strictObject({ text: text(2), score: z.number() })).min(4).max(6),
  say: z.strictObject({ low: text(28), middle: text(28), high: text(28) }),
})

/** Cut a text into chunks, then see if search can still find the full answer. */
const chunker = z.strictObject({
  kind: z.literal('chunker'),
  prompt: text(20),
  text: text(90),
  question: text(12),
  /** Must stand in the text, word for word. */
  answer: text(14),
  sizes: z.array(z.int().min(4)).min(4).max(7),
  say: z.strictObject({ cut: text(30), good: text(30), big: text(30) }),
})

/** Keyword search, vector search, and both joined with reciprocal rank fusion. */
const rankFusion = z.strictObject({
  kind: z.literal('rank-fusion'),
  prompt: text(20),
  query: text(10),
  docs: z.array(z.strictObject({ id, text: text(10), useful: z.boolean() })).min(5).max(7),
  keyword: z.array(id).min(3),
  vector: z.array(id).min(3),
  say: z.strictObject({ keyword: text(30), vector: text(30), both: text(30) }),
})

/** What will it cost each month? The prices are made up. */
const tokenBill = z.strictObject({
  kind: z.literal('token-bill'),
  prompt: text(20),
  /** For one million tokens. */
  inPrice: z.number().positive(),
  outPrice: z.number().positive(),
  start: z.strictObject({ calls: z.int(), input: z.int(), output: z.int() }),
  max: z.strictObject({ calls: z.int(), input: z.int(), output: z.int() }),
  say: text(35),
})

export const visualSchema = z.discriminatedUnion('kind', [
  memorySteps,
  changeIt,
  sameOrEqual,
  journey,
  urlMatch,
  sortBins,
  trainLine,
  fitCurve,
  threshold,
  nextToken,
  mergeTokens,
  meaningMap,
  attention,
  temperature,
  chunker,
  rankFusion,
  tokenBill,
])

/* ---------- Card 5: exercises ---------- */

const guessOutput = z.strictObject({
  id,
  type: z.literal('guess-output'),
  question: text(20),
  code,
  request,
  options,
})

const fixBug = z.strictObject({
  id,
  type: z.literal('fix-bug'),
  question: text(25),
  code,
  request,
  /** 1 = first line. */
  brokenLine: z.int().min(1),
  /** Shown when the wrong line is tapped. */
  hint: text(30),
  /** Each option is a full replacement for the broken line, with its indentation. */
  options,
  expectedOutput: output,
})

const fillBlank = z.strictObject({
  id,
  type: z.literal('fill-blank'),
  question: text(25),
  code: code.refine((v) => v.split('___').length === 2, 'Code needs exactly one ___'),
  request,
  options,
  expectedOutput: output,
})

const arrangeLines = z.strictObject({
  id,
  type: z.literal('arrange-lines'),
  question: text(25),
  request,
  /** In the correct order. `why` explains why the line belongs there. */
  lines: z.array(z.strictObject({ text: z.string().min(1), why: text(30) })).min(3).max(5),
  /** The order first shown: indexes into `lines`. */
  shuffled: z.array(z.int().min(0)),
  /** Other orders that also give the right output. */
  alsoCorrect: z.array(z.array(z.int().min(0))).optional(),
  expectedOutput: output,
  success: text(40),
})

const multipleChoice = z.strictObject({
  id,
  type: z.literal('multiple-choice'),
  question: text(35),
  options,
})

export const exerciseSchema = z.discriminatedUnion('type', [
  guessOutput,
  fixBug,
  fillBlank,
  arrangeLines,
  multipleChoice,
])

/* ---------- "Look inside": the backend in 3D ---------- */

/** A tower. Each floor is one real step inside the system, from the input at the bottom to the answer at the top. */
export const insideSchema = z.strictObject({
  /** Says openly which numbers are real and which are made up. */
  note: text(22),
  floors: z
    .array(
      z.strictObject({
        name: text(5),
        items: z
          .array(
            z.strictObject({
              /** On the block. May be empty when `bars` say it all. */
              t: z.string().max(14),
              /** Small text above the block. */
              sub: z.string().min(1).max(10).optional(),
              /** Height of the block, 0 to 1. */
              v: z.number().min(0).max(1).optional(),
              /** A list of numbers, drawn as small bars. */
              bars: z.array(z.number().min(0).max(1)).min(2).max(5).optional(),
              /** Positions of the blocks on the floor below that this one is made from. */
              from: z.array(z.int().min(0)).min(1).optional(),
              /** The one to look at. */
              on: z.boolean().optional(),
            }),
          )
          .min(1)
          .max(6),
        say: text(32),
      }),
    )
    .min(4)
    .max(6),
})

/* ---------- The lesson ---------- */

export const lessonSchema = z.strictObject({
  $schema: z.string().optional(),
  /** Permanent. Saved progress points at it. */
  id,
  path: z.enum(['python', 'django', 'ai-basics', 'llms', 'rag', 'agents']),
  module: z.string().min(1),
  order: z.int().min(1),
  title: text(8),
  summary: text(16),
  minutes: z.int().min(3).max(5),
  analogy: z.strictObject({
    title: text(10),
    text: text(60),
    /** What Pip, the guide, holds up. */
    prop: z.enum(['book', 'phone', 'box', 'map', 'scissors', 'letter', 'key', 'tool', 'lens', 'dice']).optional(),
  }),
  idea: z.strictObject({ title: text(12), text: text(60) }),
  /** Every AI lesson has it. */
  inside: insideSchema.optional(),
  visual: visualSchema,
  example: z.strictObject({
    title: text(10),
    code,
    /** True only for pure Python. Django code uses `request` instead. */
    runnable: z.boolean(),
    request,
    expectedOutput: output,
    note: text(35),
  }).refine((e) => !(e.runnable && e.request), 'Django code cannot run on the phone: set runnable to false'),
  exercises: z.array(exerciseSchema).length(3),
  /** Card 8: how this looks in a real job. One thing teams do, and one mistake they avoid. */
  atWork: z.strictObject({ title: text(10), text: text(65) }),
  interview: z.strictObject({
    question: text(25),
    answer: text(75).refine((v) => {
      const n = countSentences(v)
      return n >= 2 && n <= 3
    }, 'The spoken answer must be 2 or 3 sentences'),
    /** The three things a good answer says. The learner ticks the ones they said aloud. */
    points: z.array(text(10)).length(3),
    /** What the interviewer asks next. */
    followUps: z.array(z.strictObject({ question: text(25), answer: text(50) })).length(2),
  }),
  sources: z.array(z.url()).min(1),
})

export type Lesson = z.infer<typeof lessonSchema>
export type Exercise = z.infer<typeof exerciseSchema>
export type Visual = z.infer<typeof visualSchema>
export type MemoryObject = z.infer<typeof memoryObject>
export type Option = z.infer<typeof option>
