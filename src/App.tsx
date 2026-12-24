import { App as Phone } from '@capacitor/app'
import { MotionConfig } from 'motion/react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Badges } from './components/Badges'
import { Career } from './components/Career'
import { Checkpoint } from './components/Checkpoint'
import { Home } from './components/Home'
import { LessonPlayer } from './components/LessonPlayer'
import { ProjectPage } from './components/ProjectPage'
import { ReviewRun } from './components/ReviewRun'
import { Round } from './components/Round'
import { SafetyNet } from './components/SafetyNet'
import { Tabs, type Tab } from './components/Tabs'
import { Today } from './components/Today'
import { TutorPage } from './components/TutorPage'
import { modules } from './content/lessons'
import { PATHS } from './content/paths'
import { projects } from './content/projects'
import type { Lesson } from './content/schema'
import { closeTop } from './lib/back'
import { keepDataSafe, loadGame } from './lib/db'
import { badgesOf, emptyGame, nextGoal, reviewsOf, type Game, type Goal, type RoundKind } from './lib/game'
import { useLearningTime } from './lib/useLearningTime'

type View =
  | { kind: 'tab' }
  | { kind: 'badges' }
  | { kind: 'play'; goal: Goal; visit: number }
  | { kind: 'review' }
  | { kind: 'round'; round: RoundKind }
  | { kind: 'project'; id: string }
  | { kind: 'tutor' }

const lessons = modules.flatMap((m) => m.lessons)
const exercises = new Map(lessons.flatMap((l) => l.exercises.map((e) => [e.id, e] as const)))
const badges = (game: Game) => badgesOf(game, modules, projects, (path) => PATHS.find((p) => p.id === path)!.name)

/** Open the map where the learner was last. */
function lastPath(game: Game): Lesson['path'] {
  const latest = lessons
    .filter((l) => game.lessons.has(l.id))
    .sort((a, b) => game.lessons.get(b.id)!.updatedAt - game.lessons.get(a.id)!.updatedAt)[0]
  return latest?.path ?? 'ai-basics'
}

/** The next goal on this path. When the path is walked, the next path begins. */
function goalOn(path: Lesson['path'], game: Game) {
  const from = PATHS.findIndex((p) => p.id === path)
  const goals = [...PATHS.slice(from), ...PATHS.slice(0, from)].map((p) => nextGoal(modules.filter((m) => m.path === p.id), game))
  return goals.find((g) => g.kind === 'checkpoint' || g.why === 'start' || g.why === 'continue') ?? goals[0]!
}

export function App() {
  const [game, setGame] = useState<Game | null>(null)
  const [view, setView] = useState<View>({ kind: 'tab' })
  const [tab, setTab] = useState<Tab>('trail')
  const [picked, setPicked] = useState<Lesson['path'] | null>(null)
  const [failed, setFailed] = useState(false)
  useLearningTime(view.kind === 'play' || view.kind === 'review' || view.kind === 'round')

  const refresh = useCallback(async () => {
    try {
      setGame(await loadGame())
    } catch (error) {
      console.error('Could not read progress', error)
      setFailed(true)
      setGame((old) => old ?? emptyGame())
    }
  }, [])

  useEffect(() => {
    void keepDataSafe()
    void refresh()
  }, [refresh])

  const show = useCallback((next: View) => void refresh().then(() => setView(next)), [refresh])
  const back = useCallback(() => show({ kind: 'tab' }), [show])
  const open = useCallback(
    (goal: Goal) => {
      setPicked(null) // The map opens on the path of this lesson.
      void refresh().then(() => setView((old) => ({ kind: 'play', goal, visit: old.kind === 'play' ? old.visit + 1 : 0 })))
    },
    [refresh],
  )
  const onFail = useCallback(() => setFailed(true), [])

  // The phone's back button goes back one screen, then to the trail, then leaves the app.
  useEffect(() => {
    const listener = Phone.addListener('backButton', () => {
      if (closeTop()) return
      if (view.kind !== 'tab') back()
      else if (tab !== 'trail') setTab('trail')
      else void Phone.minimizeApp()
    })
    return () => void listener.then((l) => l.remove())
  }, [view, tab, back])

  if (!game) return null

  function screen(game: Game): ReactNode {
    const path = picked ?? lastPath(game)
    const shared = { game, badges, onClose: back, onFail }
    switch (view.kind) {
      case 'badges':
        return <Badges badges={badges(game)} onClose={back} />
      case 'review':
        return <ReviewRun find={(id) => exercises.get(id)} {...shared} />
      case 'round':
        return <Round kind={view.round} lessons={lessons} onOpenLesson={(lessonId) => open({ kind: 'lesson', lessonId, why: 'start' })} {...shared} />
      case 'tutor':
        return <TutorPage onClose={back} />
      case 'project':
        return <ProjectPage project={projects.find((p) => p.id === view.id)!} game={game} onChange={() => void refresh()} onClose={back} onFail={onFail} />
      case 'play': {
        const { goal, visit } = view
        const module = modules.find((m) => (goal.kind === 'checkpoint' ? m.id === goal.moduleId : m.lessons.some((l) => l.id === goal.lessonId)))!
        const play = { ...shared, goalAfter: (after: Game) => ({ goal: goalOn(module.path, after), modules }), onOpen: open }
        return goal.kind === 'checkpoint' ? (
          <Checkpoint key={visit} module={module} {...play} />
        ) : (
          <LessonPlayer key={visit} lesson={module.lessons.find((l) => l.id === goal.lessonId)!} {...play} />
        )
      }
      case 'tab':
        return (
          <div className="flex h-full flex-col">
            {tab === 'trail' && <Home modules={modules} game={game} badges={badges(game)} path={path} onPath={setPicked} onOpen={open} onBadges={() => setView({ kind: 'badges' })} />}
            {tab === 'today' && <Today game={game} onLesson={() => open(goalOn(path, game))} onReview={() => show({ kind: 'review' })} onSpeak={() => show({ kind: 'round', round: 'phone' })} />}
            {tab === 'career' && (
              <Career
                modules={modules}
                projects={projects}
                game={game}
                onRound={(round) => show({ kind: 'round', round })}
                onModule={(module) => {
                  setPicked(module.path)
                  setTab('trail')
                }}
                onProject={(id) => show({ kind: 'project', id })}
                onTutor={() => show({ kind: 'tutor' })}
                onLoaded={() => void refresh()}
              />
            )}
            <Tabs tab={tab} waiting={reviewsOf(game.answers).due.length} onTab={setTab} />
          </div>
        )
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      {failed && (
        <p role="alert" className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+8px)] z-20 rounded-well bg-bad p-4 font-semibold text-status-ink">
          Your progress could not be read or saved. Restart PyPath. Do not uninstall it.
        </p>
      )}
      <SafetyNet onLeave={back}>
        <div key={view.kind === 'play' ? `play-${view.visit}` : view.kind} className={`h-full ${view.kind === 'tab' ? 'step-back' : 'step-in'}`}>{screen(game)}</div>
      </SafetyNet>
    </MotionConfig>
  )
}
