import { useRef, useState } from 'react'
import type { Module } from '../content/paths'
import type { Project } from '../content/projects'
import { openBackup, saveBackup } from '../lib/files'
import { isAi, ROUNDS, skillOf, type Game, type RoundKind } from '../lib/game'
import { plural } from '../lib/words'
import { Check, Next } from './icons'
import { Heading } from './Page'
import { PipFace, PipSays } from './Pip'

const row = 'flex min-h-17 w-full items-center gap-4 rounded-well bg-page px-4 py-3 text-left'

function Backup({ onLoaded }: { onLoaded: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [news, setNews] = useState('')
  const button = 'min-h-14 flex-1 rounded-pill bg-page px-4 text-[17px] font-bold'
  return (
    <section>
      <Heading>Your progress as a file</Heading>
      <p className="mb-3 text-[16px] text-soft">Save it in Google Drive or send it to yourself. Loading a file only adds progress. It never deletes any.</p>
      <div className="flex gap-2">
        <button className={button} onClick={() => void saveBackup().then((ok) => setNews(ok ? 'The file is ready.' : ''), (e) => { console.error(e); setNews('The file could not be made. Please try again.') })}>
          Save file
        </button>
        <button className={button} onClick={() => input.current?.click()}>Load file</button>
      </div>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          void openBackup(file).then(
            (ok) => {
              setNews(ok ? 'Loaded. Your progress is here.' : 'This is not a PyPath file. Nothing was changed.')
              if (ok) onLoaded()
            },
            (error) => {
              console.error(error)
              setNews('The file could not be loaded. Nothing was changed.')
            },
          )
        }}
      />
      <p role="status" className="mt-3 min-h-6 text-[16px] font-semibold">{news}</p>
    </section>
  )
}

type Props = { modules: Module[]; projects: Project[]; game: Game; onRound: (kind: RoundKind) => void; onModule: (module: Module) => void; onProject: (id: string) => void; onTutor: () => void; onLoaded: () => void }

/** Everything that points at the job: mock interviews, skills, projects. */
export function Career({ modules, projects, game, onRound, onModule, onProject, onTutor, onLoaded }: Props) {
  const skills = modules.map((m) => skillOf(m, game))
  const ai = skills.filter((s) => isAi(s.module.path))
  const ready = ai.filter((s) => s.level === 'Can explain it').length
  return (
    <main className="page-scroll appear flex min-h-0 flex-1 flex-col gap-8 px-5 pt-[calc(env(safe-area-inset-top)+18px)] pb-8">
      <div className="flex flex-col gap-5">
        <h1 className="text-[30px] leading-none font-extrabold tracking-[-0.02em]">On the way to AI engineer</h1>
        <PipSays mood="listen">
          <p className="text-[18px] leading-snug font-semibold">
            You can explain {ready} of {ai.length} AI skills. {ready === ai.length ? 'Now show your projects.' : 'Talk to me: it is the best practice.'}
          </p>
        </PipSays>
      </div>

      <section>
        <Heading>Mock interviews</Heading>
        <ul className="flex flex-col gap-2">
          {(Object.keys(ROUNDS) as RoundKind[]).map((kind) => {
            const best = Math.max(-1, ...game.rounds.filter((r) => r.kind === kind).map((r) => Math.round((r.said / r.of) * 100)))
            return (
              <li key={kind}>
                <button onClick={() => onRound(kind)} className={row}>
                  <span className="flex-1">
                    <span className="block text-[18px] leading-tight font-bold">{ROUNDS[kind].name}</span>
                    <span className="mt-1 block text-[15px] leading-snug text-soft">{ROUNDS[kind].about}</span>
                  </span>
                  {best >= 0 && <strong className="text-trail tabular-nums">{best}%</strong>}
                  <Next size={20} />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <Heading>Skills</Heading>
        <ul className="flex flex-col">
          {skills.map(({ module, score, level, next }) => (
            <li key={module.id}>
              <button onClick={() => onModule(module)} className="w-full rounded-well py-3 text-left">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[17px] leading-tight font-bold">{module.name}</span>
                  <span className={`shrink-0 text-[15px] font-semibold ${level === 'Can explain it' ? 'text-trail' : 'text-soft'}`}>{level}</span>
                </span>
                <span className="mt-2 block h-2 overflow-hidden rounded-pill bg-lift"><span className="grow block h-full rounded-pill bg-trail" style={{ width: `${score * 100}%` }} /></span>
                <span className="mt-1.5 block text-[15px] text-soft">{next}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[15px] text-soft">This shows your practice in PyPath. It is not a promise of a job. Real interviews also ask about things you built.</p>
      </section>

      <section>
        <Heading>Build these on your laptop</Heading>
        <ul className="flex flex-col gap-2">
          {projects.map((project) => {
            const done = project.steps.filter((s) => game.ticks.has(`${project.id}/${s.id}`)).length
            const built = done === project.steps.length
            return (
              <li key={project.id}>
                <button onClick={() => onProject(project.id)} className={row}>
                  <span className="flex-1">
                    <span className="block text-[18px] leading-tight font-bold">{project.title}</span>
                    <span className="mt-1 block text-[15px] text-soft">{built ? 'Built' : done ? `${done} of ${plural(project.steps.length, 'step')}` : plural(project.steps.length, 'step')}</span>
                  </span>
                  {built ? <span className="text-trail"><Check /></span> : <Next size={20} />}
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section>
        <Heading>AI tutor</Heading>
        <button onClick={onTutor} className={row}>
          <PipFace size={40} />
          <span className="flex-1">
            <span className="block text-[18px] leading-tight font-bold">Ask Pip</span>
            <span className="mt-1 block text-[15px] leading-snug text-soft">Needs internet and your NVIDIA key. Find it in every lesson, next to "Next".</span>
          </span>
          <Next size={20} />
        </button>
      </section>

      <Backup onLoaded={onLoaded} />
    </main>
  )
}
