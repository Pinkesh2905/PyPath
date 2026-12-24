import { useRef, useState } from 'react'
import type { Module } from '../content/paths'
import { loadGame, passCheckpoint, saveTry } from '../lib/db'
import { LANTERNS, pickQuestions, type Badge, type Game, type Goal } from '../lib/game'
import { ExerciseView } from './exercises'
import { Close, Lantern } from './icons'
import { goalText, plural } from '../lib/words'
import { BigButton, Marks, PlainButton, Results } from './Results'
import { Rich } from './Rich'

type Props = {
  module: Module
  game: Game
  badges: (game: Game) => Badge[]
  goalAfter: (game: Game) => { goal: Goal; modules: Module[] }
  onClose: () => void
  onOpen: (goal: Goal) => void
  onFail: () => void
}

/** Five mixed questions from the whole module. Three lanterns: a wrong first try puts one out. */
export function Checkpoint({ module, game, badges, goalAfter, onClose, onOpen, onFail }: Props) {
  const [before] = useState(game)
  const [questions, setQuestions] = useState(() => pickQuestions(module))
  const [at, setAt] = useState(0)
  const [lanterns, setLanterns] = useState(LANTERNS)
  const [solved, setSolved] = useState(false)
  const [after, setAfter] = useState<Game | null>(null)
  const tried = useRef(false)
  const { lessonId, exercise } = questions[at]!
  const out = lanterns === 0
  const last = at === questions.length - 1

  function onTry(right: boolean) {
    const first = !tried.current
    tried.current = true
    if (first && !right) setLanterns(lanterns - 1)
    if (right) setSolved(true)
    void saveTry({ lessonId, exerciseId: exercise.id }, right, first, false).catch(onFail)
  }

  async function next() {
    if (out || last) {
      try {
        if (!out) await passCheckpoint(module.id, lanterns, lanterns === LANTERNS)
        setAfter(await loadGame())
      } catch (error) {
        console.error(error)
        onFail()
      }
      return
    }
    tried.current = false
    setSolved(false)
    setAt(at + 1)
  }

  if (after) {
    const { goal, modules } = goalAfter(after)
    const text = goalText(goal, modules)
    return (
      <Results
        title={out ? 'The lanterns are out' : 'Checkpoint passed'}
        mood={out ? 'think' : 'cheer'}
        marks={<Marks count={lanterns} label={`${plural(lanterns, 'lantern')} left`} render={(on) => <Lantern lit={on} size={60} />} />}
        before={before}
        after={after}
        badges={badges}
        actions={
          <>
            {out ? (
              <BigButton
                onClick={() => {
                  tried.current = false
                  setQuestions(pickQuestions(module))
                  setLanterns(LANTERNS)
                  setSolved(false)
                  setAt(0)
                  setAfter(null)
                }}
              >
                Try again
              </BigButton>
            ) : (
              <BigButton small={text.action} onClick={() => onOpen(goal)}>{text.title}</BigButton>
            )}
            <PlainButton onClick={onClose}>Back</PlainButton>
          </>
        }
      >
        {out
          ? 'Nothing is lost. You read why each answer was wrong, and that is how it sticks. The next try has a new mix of questions.'
          : lanterns === LANTERNS
            ? 'Not one mistake. You know this part well.'
            : `You reached the top with ${plural(lanterns, 'lantern')}. Come back any time to keep all three.`}
      </Results>
    )
  }

  return (
    <main className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      <h1 className="sr-only">Checkpoint: {module.name}</h1>
      <header className="flex items-center gap-2 py-2 pr-5 pl-2">
        <button onClick={onClose} aria-label="Leave checkpoint" className="grid size-12 place-items-center rounded-pill">
          <Close />
        </button>
        <p className="flex-1 text-[16px] font-semibold">
          Question {at + 1} of {questions.length}
        </p>
        <div className="flex gap-1" role="img" aria-label={`${plural(lanterns, 'lantern')} left`}>
          {[1, 2, 3].map((n) => <Lantern key={n} lit={n <= lanterns} />)}
        </div>
      </header>
      <section key={exercise.id} className="appear mx-4 min-h-0 flex-1 overflow-hidden rounded-page bg-page">
        <div className="page-scroll h-full">
          <div className="flex min-h-full flex-col gap-5 px-5 pt-7 pb-8">
            <h2 className="text-[21px] leading-[1.35] font-bold"><Rich>{exercise.question}</Rich></h2>
            <ExerciseView exercise={exercise} onTry={onTry} />
          </div>
        </div>
      </section>
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
        <button
          onClick={() => void next()}
          disabled={!solved && !out}
          className="min-h-15 w-full rounded-pill bg-trail text-[18px] font-bold text-trail-ink disabled:bg-page disabled:text-soft"
        >
          {out ? 'See the result' : !solved ? 'Find the right answer first' : last ? 'Finish' : 'Next question'}
        </button>
      </div>
    </main>
  )
}
