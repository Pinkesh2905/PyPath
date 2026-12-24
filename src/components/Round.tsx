import { useState } from 'react'
import type { Lesson } from '../content/schema'
import { finishRound, loadGame, saveSpoken } from '../lib/db'
import { pickRound, ROUNDS, type Badge, type Game, type RoundKind } from '../lib/game'
import { QuestionScreen } from './Page'
import { PlainButton, Results } from './Results'
import { Speak } from './Speak'

type Props = { kind: RoundKind; lessons: Lesson[]; game: Game; badges: (game: Game) => Badge[]; onClose: () => void; onOpenLesson: (id: string) => void; onFail: () => void }

/** A mock interview. Pip asks, the learner answers aloud and marks the answer honestly. */
export function Round({ kind, lessons, game, badges, onClose, onOpenLesson, onFail }: Props) {
  const [before] = useState(game)
  const [questions] = useState(() => pickRound(kind, lessons, game))
  const [said, setSaid] = useState<(number | null)[]>(() => questions.map(() => null))
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [after, setAfter] = useState<Game | null>(null)
  const { name } = ROUNDS[kind]
  const { lesson, followUp } = questions[at]!
  const last = at === questions.length - 1
  const total = said.reduce<number>((sum, n) => sum + (n ?? 0), 0)
  const of = questions.length * 3

  async function next() {
    setBusy(true)
    try {
      await saveSpoken(lesson.id, said[at] ?? 0)
      if (last) {
        await finishRound(kind, total, of)
        setAfter(await loadGame())
      } else setAt(at + 1)
    } catch (error) {
      console.error(error)
      onFail()
    }
    setBusy(false)
  }

  if (after) {
    const weak = questions.filter((_, i) => (said[i] ?? 0) < 2).slice(0, 3)
    return (
      <Results
        title={`${name} done`}
        mood={total / of >= 0.6 ? 'cheer' : 'think'}
        marks={<strong className="text-[52px] leading-none text-trail tabular-nums">{total}/{of}</strong>}
        before={before}
        after={after}
        badges={badges}
        actions={<PlainButton onClick={onClose}>Back</PlainButton>}
      >
        <p>You said {total} of {of} points. Only you can hear your answers, so this number is as honest as you are.</p>
        {weak.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            <p className="font-bold">Walk these again:</p>
            {weak.map(({ lesson: l }) => (
              <button key={l.id} onClick={() => onOpenLesson(l.id)} className="min-h-13 rounded-well bg-page px-4 py-2 text-left font-semibold">{l.title}</button>
            ))}
          </div>
        )}
      </Results>
    )
  }

  return (
    <QuestionScreen title={name} count={`${at + 1} of ${questions.length}`} cardKey={lesson.id} onClose={onClose} action={said[at] === null ? 'Answer aloud first' : last ? 'Finish' : 'Next question'} disabled={said[at] === null || busy} onAction={() => void next()}>
      <Speak lesson={lesson} followUps={followUp ? [followUp] : []} onSaid={(n) => setSaid((old) => old.with(at, n))} />
    </QuestionScreen>
  )
}
