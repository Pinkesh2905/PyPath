import type { Project } from '../content/projects'
import { setTick } from '../lib/db'
import { STEPS, type Game } from '../lib/game'
import { Back, Check } from './icons'
import { Heading } from './Page'
import { PipSays } from './Pip'
import { Rich } from './Rich'

type Props = { project: Project; game: Game; onChange: () => void; onClose: () => void; onFail: () => void }

export function ProjectPage({ project, game, onChange, onClose, onFail }: Props) {
  const isDone = (id: string) => game.ticks.has(`${project.id}/${id}`)
  const all = project.steps.every((s) => isDone(s.id))
  return (
    <main className="flex h-full flex-col">
      <div className="page-scroll flex min-h-0 flex-1 flex-col gap-6 px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-6">
        <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance">{project.title}</h1>
        <p className="text-[19px]"><Rich>{project.what}</Rich></p>
        <dl className="flex flex-col gap-3 text-[16px]">
          <div><dt className="font-bold text-trail">What it shows</dt><dd>{project.shows}</dd></div>
          <div><dt className="font-bold text-trail">Tools</dt><dd>{project.tools}</dd></div>
        </dl>
        <section>
          <Heading right={`+${STEPS.projectStep} steps each`}>Steps</Heading>
          <ol className="flex flex-col gap-2">
            {project.steps.map((s, i) => {
              const done = isDone(s.id)
              return (
                <li key={s.id}>
                  <button aria-pressed={done} onClick={() => void setTick(`${project.id}/${s.id}`, !done).then(onChange, onFail)} className={`flex w-full items-start gap-3 rounded-well px-4 py-3.5 text-left ${done ? 'bg-lift' : 'bg-page'}`}>
                    <span className={`grid size-8 shrink-0 place-items-center rounded-pill text-[16px] font-extrabold ${done ? 'bg-trail text-trail-ink' : 'border-2 border-line text-soft'}`}>{done ? <Check size={20} /> : i + 1}</span>
                    <span className="flex-1 pt-0.5"><Rich>{s.text}</Rich></span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
        <section>
          <Heading>Talk about it</Heading>
          <PipSays mood={all ? 'cheer' : 'listen'}><p>{project.tell}</p></PipSays>
        </section>
      </div>
      <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
        <button onClick={onClose} className="flex min-h-15 w-full items-center justify-center gap-1 rounded-pill bg-page text-[18px] font-bold"><Back size={22} />Back</button>
      </div>
    </main>
  )
}
