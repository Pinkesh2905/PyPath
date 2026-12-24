import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Lesson } from '../content/schema'
import type { Module } from '../content/paths'
import { DJANGO_VERSION } from '../content/django'
import { completeLesson, loadGame, saveCard, saveSpoken, saveTry } from '../lib/db'
import { inARow, starsFor, type Badge, type Game, type Goal } from '../lib/game'
import { hasKey } from '../lib/tutor'
import type { Message } from '../lib/tutor-text'
import { python } from '../python/runner'
import { cardsOf } from '../lib/cards'
import { AskPip } from './AskPip'
import { Inside } from './Inside'
import { CodeBlock, codeText } from './Code'
import { CodeRequest } from './CodeRequest'
import { ExerciseView } from './exercises'
import { goalText, plural } from '../lib/words'
import { Back, Close, Next, Star } from './icons'
import { Pip, PipFace } from './Pip'
import { BigButton, Marks, PlainButton, Results } from './Results'
import { Rich } from './Rich'
import { RunnableCode } from './RunnableCode'
import { Speak } from './Speak'
import { TrailProgress } from './TrailProgress'
import { VisualView } from './visuals'

const heading = 'text-[27px] leading-[1.2] font-extrabold tracking-[-0.01em] text-balance'

type Props = {
  lesson: Lesson
  game: Game
  badges: (game: Game) => Badge[]
  goalAfter: (game: Game) => { goal: Goal; modules: Module[] }
  onClose: () => void
  onOpen: (goal: Goal) => void
  onFail: () => void
}

export function LessonPlayer({ lesson, game, badges, goalAfter, onClose, onOpen, onFail }: Props) {
  /** Progress when this visit began, to show what was earned. */
  const [before] = useState(game)
  const saved = before.lessons.get(lesson.id)
  const kinds = useMemo(() => cardsOf(lesson), [lesson])
  const startAt = Math.min(saved?.card ?? 0, kinds.length - 1)
  const [at, setAt] = useState(startAt)
  const [after, setAfter] = useState<Game | null>(null)
  const finished = after !== null
  /** Kept when the learner leaves and comes back, so a first try is really the first. */
  const firstTries = useRef<Record<string, boolean>>({ ...saved?.tries })
  const run = useRef(inARow(before.answers))
  const [reward, setReward] = useState<{ card: number; text: string } | null>(null)
  const pager = useRef<HTMLDivElement>(null)
  const [asking, setAsking] = useState(false)
  const [chat, setChat] = useState<Message[]>([])
  /** Pip offers a hint on this card, after a wrong answer. Only when the tutor is set up. */
  const [helpOn, setHelpOn] = useState<number | null>(null)
  const tutor = useRef(false)
  useEffect(() => void hasKey().then((yes) => (tutor.current = yes), () => {}), [asking])
  /** Points said aloud on the interview card. Null: the learner did not answer. */
  const said = useRef<number | null>(null)

  useEffect(() => {
    if (!lesson.example.runnable) return
    void python.prepare() // Load Python now, so it is ready when the code card comes.
    return () => python.stop()
  }, [lesson])

  useEffect(() => {
    if (!finished) void saveCard(lesson.id, at).catch(onFail)
  }, [lesson.id, at, finished])

  async function recordTry(card: number, exerciseId: string, right: boolean) {
    setHelpOn(!right && tutor.current ? card : null)
    const first = !(exerciseId in firstTries.current)
    if (first) {
      firstTries.current[exerciseId] = right
      run.current = right ? run.current + 1 : 0
    }
    try {
      const steps = await saveTry({ lessonId: lesson.id, exerciseId }, right, first, true)
      const news = [steps > 0 && `+${steps} steps`, first && right && run.current >= 3 && `${run.current} in a row`].filter(Boolean)
      if (news.length) setReward({ card, text: news.join(', ') })
    } catch (error) {
      console.error(error)
      onFail()
    }
  }

  const cards: { label: string; body: ReactNode; bright?: boolean }[] = [
    {
      label: 'In real life',
      bright: true,
      body: (
        <>
          <h2 className="text-[34px] leading-[1.1] font-extrabold tracking-[-0.015em] text-balance"><Rich>{lesson.analogy.title}</Rich></h2>
          <p className="text-[21px] leading-[1.5] font-medium"><Rich>{lesson.analogy.text}</Rich></p>
          <div className="-mt-1 -mb-5 flex flex-1 items-end justify-center"><Pip mood="show" prop={lesson.analogy.prop} size={90} onTrail /></div>
        </>
      ),
    },
    {
      label: 'The idea',
      body: (
        <>
          <h2 className={heading}><Rich>{lesson.idea.title}</Rich></h2>
          <p className="text-[20px] leading-[1.6]"><Rich>{lesson.idea.text}</Rich></p>
        </>
      ),
    },
    ...(lesson.inside ? [{ label: 'Look inside', body: <Inside scene={lesson.inside} /> }] : []),
    {
      label: 'Try it',
      body: (
        <>
          <h2 className="text-[20px] leading-[1.35] font-bold"><Rich>{lesson.visual.prompt}</Rich></h2>
          <VisualView visual={lesson.visual} />
        </>
      ),
    },
    {
      label: 'The code',
      body: (
        <>
          <h2 className={heading}><Rich>{lesson.example.title}</Rich></h2>
          {lesson.example.runnable ? (
            <RunnableCode code={lesson.example.code} />
          ) : (
            <>
              <CodeBlock code={lesson.example.code} />
              {lesson.example.request && <CodeRequest url={lesson.example.request} />}
              <pre className={`${codeText} rounded-well border-2 border-line px-4 py-3`}>{lesson.example.expectedOutput}</pre>
              {lesson.path === 'django' && (
                <p className="text-[15px] text-soft">A saved answer from real Django {DJANGO_VERSION}. Imports are hidden to keep it short.</p>
              )}
            </>
          )}
          <p className="text-[18px]"><Rich>{lesson.example.note}</Rich></p>
        </>
      ),
    },
    ...lesson.exercises.map((exercise, i) => ({
      label: `Exercise ${i + 1} of 3`,
      body: (
        <>
          <h2 className="text-[21px] leading-[1.35] font-bold"><Rich>{exercise.question}</Rich></h2>
          <ExerciseView exercise={exercise} onTry={(right) => void recordTry(kinds.indexOf('exercise-1') + i, exercise.id, right)} />
        </>
      ),
    })),
    {
      label: 'At work',
      body: (
        <>
          <h2 className={heading}><Rich>{lesson.atWork.title}</Rich></h2>
          <p className="text-[20px] leading-[1.6]"><Rich>{lesson.atWork.text}</Rich></p>
          <div className="mt-auto flex justify-end"><Pip mood="think" size={92} /></div>
        </>
      ),
    },
    { label: 'Say it in an interview', body: <Speak lesson={lesson} followUps={lesson.interview.followUps} onSaid={(n) => (said.current = n)} /> },
  ]
  const lastCard = cards.length - 1

  // Open on the saved card.
  useEffect(() => {
    const page = pager.current?.children[startAt] as HTMLElement | undefined
    if (page && startAt > 0) pager.current!.scrollTo({ left: page.offsetLeft - 16, behavior: 'instant' })
  }, [startAt])

  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  /** Where the pager is heading. A quick second tap on Next must count from here, not from the old card. */
  const goal = useRef(startAt)
  const gliding = useRef(false)
  function go(index: number) {
    goal.current = Math.min(lastCard, Math.max(0, index))
    gliding.current = goal.current !== at
    const page = pager.current?.children[goal.current] as HTMLElement | undefined
    if (page) pager.current!.scrollTo({ left: page.offsetLeft - 16, behavior: calm ? 'instant' : 'smooth' })
  }

  function onScroll() {
    const box = pager.current!
    const width = (box.children[0] as HTMLElement).offsetWidth + 10
    const index = Math.min(lastCard, Math.max(0, Math.round(box.scrollLeft / width)))
    if (index === goal.current) gliding.current = false
    if (!gliding.current) goal.current = index // The learner is swiping by hand.
    if (index !== at) {
      setAt(index)
      ;(document.activeElement as HTMLElement | null)?.blur?.()
    }
  }

  async function finish() {
    try {
      if (said.current !== null) await saveSpoken(lesson.id, said.current)
      await completeLesson(lesson.id, starsFor(Object.values(firstTries.current).filter(Boolean).length))
      setAfter(await loadGame())
    } catch (error) {
      console.error(error)
      onFail()
    }
  }

  if (after) {
    const right = Object.values(firstTries.current).filter(Boolean).length
    const tried = Object.keys(firstTries.current).length
    const stars = starsFor(right)
    const { goal, modules } = goalAfter(after)
    const text = goalText(goal, modules)
    return (
      <Results
        title="Lesson done"
        marks={<Marks count={stars} label={plural(stars, 'star')} render={(on) => <Star filled={on} size={60} />} />}
        before={before}
        after={after}
        badges={badges}
        actions={
          <>
            <BigButton small={text.action} onClick={() => onOpen(goal)}>{text.title}</BigButton>
            <PlainButton onClick={onClose}>Back</PlainButton>
          </>
        }
      >
        {tried === 0
          ? 'You skipped the exercises. Come back for them: they bring steps and stars.'
          : right === lesson.exercises.length
            ? 'All 3 exercises right on the first try.'
            : `${right} of ${lesson.exercises.length} exercises right on the first try. Walk it again any time for more stars.`}
      </Results>
    )
  }

  return (
    <main className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
      <h1 className="sr-only">{lesson.title}</h1>
      <header className="flex items-center gap-2 py-2 pr-6 pl-2">
        <button onClick={onClose} aria-label="Close lesson" className="grid size-12 place-items-center rounded-pill">
          <Close />
        </button>
        <div className="flex-1">
          <p className="flex justify-between gap-2 text-[15px] leading-tight font-semibold text-soft">
            {cards[at]!.label}
            <span aria-live="polite">{reward?.card === at && <span key={reward.text} className="appear block text-trail">{reward.text}</span>}</span>
          </p>
          <TrailProgress count={cards.length} at={at} />
        </div>
      </header>

      <div ref={pager} onScroll={onScroll} onPointerDown={() => (gliding.current = false)} className="pager relative min-h-0 flex-1">
        {cards.map((card, i) => (
          <div key={card.label} className="min-w-0">
          <section
            aria-label={card.label}
            inert={i !== at}
            className={`deck h-full overflow-hidden rounded-page ${card.bright ? 'bg-trail text-trail-ink' : 'bg-page'}`}
          >
            <div className="page-scroll h-full">
              <div className="flex min-h-full flex-col gap-5 px-5 pt-7 pb-8">{card.body}</div>
            </div>
          </section>
          </div>
        ))}
      </div>

      <nav className="flex gap-2 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
        <button
          onClick={() => go(goal.current - 1)}
          disabled={at === 0}
          aria-label="Previous card"
          className="grid size-15 place-items-center rounded-pill bg-page disabled:text-line"
        >
          <Back />
        </button>
        <button
          onClick={() => (at === lastCard ? void finish() : go(goal.current + 1))}
          className="flex min-h-15 flex-1 items-center justify-center gap-1 rounded-pill bg-trail text-[18px] font-bold text-trail-ink"
        >
          {at === lastCard ? 'Finish lesson' : 'Next'}
          {at !== lastCard && <Next size={22} />}
        </button>
        <button onClick={() => setAsking(true)} aria-label={helpOn === at ? 'Ask Pip for a hint' : 'Ask Pip'} className={`flex h-15 min-w-15 items-center justify-center gap-1.5 rounded-pill ${helpOn === at ? 'pop bg-lift pr-4 pl-2 font-bold text-trail' : 'bg-page'}`}>
          <PipFace />
          {helpOn === at && 'Hint?'}
        </button>
      </nav>
      {asking && <AskPip lesson={lesson} card={kinds[at]!} chat={chat} setChat={setChat} onClose={() => setAsking(false)} />}
    </main>
  )
}
