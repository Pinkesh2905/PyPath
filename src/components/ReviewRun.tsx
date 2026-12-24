import { useRef, useState } from 'react'
import type { Exercise } from '../content/schema'
import { loadGame, saveReview } from '../lib/db'
import { REVIEW_MAX, reviewsOf, type Badge, type Game } from '../lib/game'
import { plural } from '../lib/words'
import { ExerciseView } from './exercises'
import { QuestionScreen } from './Page'
import { PlainButton, Results } from './Results'
import { Rich } from './Rich'

type Props = { game: Game; find: (exerciseId: string) => Exercise | undefined; badges: (game: Game) => Badge[]; onClose: () => void; onFail: () => void }

/** Questions that were missed before, on the day they come back. */
export function ReviewRun({ game, find, badges, onClose, onFail }: Props) {
  const [before] = useState(game)
  const [items] = useState(() =>
    reviewsOf(game.answers).due.flatMap((r) => {
      const exercise = find(r.exerciseId)
      return exercise ? [{ ...r, exercise }] : []
    }).slice(0, REVIEW_MAX),
  )
  const [at, setAt] = useState(0)
  const [solved, setSolved] = useState(false)
  const [after, setAfter] = useState<Game | null>(null)
  const tried = useRef(false)
  const right = useRef(0)
  const item = items[at]
  const last = at === items.length - 1

  function onTry(ok: boolean) {
    if (ok) setSolved(true)
    if (tried.current || !item) return
    tried.current = true
    if (ok) right.current++
    void saveReview({ lessonId: item.lessonId, exerciseId: item.exerciseId, stage: item.stage }, ok).catch(onFail)
  }

  function next() {
    if (last) return void loadGame().then(setAfter).catch(onFail)
    tried.current = false
    setSolved(false)
    setAt(at + 1)
  }

  if (after || !item) {
    const missed = items.length - right.current
    return (
      <Results title="Review done" marks={<strong className="text-[52px] leading-none text-trail tabular-nums">{right.current}/{items.length}</strong>} before={before} after={after ?? before} badges={badges} actions={<PlainButton onClick={onClose}>Back</PlainButton>}>
        {missed ? `${plural(missed, 'question')} will come back tomorrow. That is how it sticks.` : 'You remembered every one. They come back later, after a longer break.'}
      </Results>
    )
  }

  return (
    <QuestionScreen title="Review" count={`${at + 1} of ${items.length}`} cardKey={item.exerciseId} onClose={onClose} action={!solved ? 'Find the right answer first' : last ? 'Finish' : 'Next question'} disabled={!solved} onAction={next}>
      <h2 className="text-[21px] leading-[1.35] font-bold"><Rich>{item.exercise.question}</Rich></h2>
      <ExerciseView exercise={item.exercise} onTry={onTry} />
    </QuestionScreen>
  )
}
