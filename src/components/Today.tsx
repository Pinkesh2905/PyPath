import { dayKey, GOAL_SECONDS, questsOf, reviewsOf, shiftDay, streakNow, type Game, type Quest } from '../lib/game'
import { plural } from '../lib/words'
import { Check, Next } from './icons'
import { PipSays } from './Pip'
import { Heading } from './Page'

/** Seven trail marks, like the painted marks on trees. One for each of the last seven days. */
function Week({ game }: { game: Game }) {
  const today = dayKey()
  const { current } = streakNow(game, today)
  const minutes = Math.min(10, Math.floor((game.days.get(today)?.seconds ?? 0) / 60))
  const doneToday = game.days.get(today)?.finished
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex gap-1.5" role="img" aria-label={`${plural(current, 'day')} in a row`}>
        {[-6, -5, -4, -3, -2, -1, 0].map((by) => {
          const day = shiftDay(today, by)
          const done = game.days.get(day)?.finished
          return (
            <span key={day} className="flex flex-col items-center gap-1">
              <span className={`h-6 w-3.5 rounded-[3px] ${done ? 'bg-trail' : by === 0 ? 'border-2 border-trail' : 'bg-lift'}`} />
              <span className={`text-[13px] leading-none ${by === 0 ? 'font-bold' : 'text-soft'}`}>
                {new Date(`${day}T12:00`).toLocaleDateString('en', { weekday: 'narrow' })}
              </span>
            </span>
          )
        })}
      </div>
      <p className="text-right text-[15px] leading-snug">
        <strong className="block">{current ? `${plural(current, 'day')} in a row` : 'Start a streak today'}</strong>
        <span className="text-soft">
          {minutes * 60 >= GOAL_SECONDS ? 'Goal done: 10 minutes' : current > 0 && !doneToday ? 'One lesson keeps it going' : `${minutes} of 10 minutes today`}
        </span>
      </p>
    </div>
  )
}

const dayName = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en', { weekday: 'long' })

type Props = { game: Game; onLesson: () => void; onReview: () => void; onSpeak: () => void }

/** One small plan for today: three quests, and the questions that are back for review. */
export function Today({ game, onLesson, onReview, onSpeak }: Props) {
  const today = dayKey()
  const quests = questsOf(today, game)
  const { due, waiting, next, learned } = reviewsOf(game.answers, today)
  const left = quests.filter((q) => !q.done).length
  const go = (quest: Quest) => (quest.kind === 'review' ? onReview : quest.kind === 'spoken' ? onSpeak : onLesson)()
  const hello =
    left === 0
      ? 'All three done. Rest well. Sleep helps your memory.'
      : due.length
        ? `${due.length === 1 ? 'One old question is' : `${due.length} old questions are`} back. Start there: it is quick.`
        : left < 3
          ? `Nice walk. ${left === 1 ? 'One quest' : `${left} quests`} to go.`
          : 'Hi! Three small quests for today. Pick any one.'

  return (
    <main className="page-scroll appear flex min-h-0 flex-1 flex-col gap-6 px-5 pt-[calc(env(safe-area-inset-top)+18px)] pb-8">
      <h1 className="text-[30px] leading-none font-extrabold tracking-[-0.02em]">{dayName(today)}</h1>
      <PipSays mood={left === 0 ? 'cheer' : 'wave'}>
        <p className="text-[18px] leading-snug font-semibold">{hello}</p>
      </PipSays>
      <Week game={game} />

      <section>
        <Heading right={left === 0 ? '+15 for all three' : undefined}>Quests</Heading>
        <ul className="flex flex-col gap-2">
          {quests.map((quest) => (
            <li key={quest.id}>
              <button onClick={() => go(quest)} className="flex min-h-17 w-full items-center gap-4 rounded-well bg-page px-4 py-3 text-left">
                <span className={`grid size-9 shrink-0 place-items-center rounded-pill ${quest.done ? 'bg-trail text-trail-ink' : 'border-[3px] border-line'}`}>{quest.done && <Check size={22} />}</span>
                <span className="flex-1">
                  <span className="block text-[17px] leading-snug font-bold">{quest.text}</span>
                  <span className="mt-1.5 flex gap-1" role="img" aria-label={`${quest.have} of ${quest.need}`}>
                    {Array.from({ length: quest.need }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-pill ${i < quest.have ? 'bg-trail' : 'bg-line'}`} />)}
                  </span>
                </span>
                {!quest.done && <Next size={20} />}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[15px] text-soft">+10 steps each, +15 more for all three. New quests come at midnight.</p>
      </section>

      <section>
        <Heading>Reviews</Heading>
        {due.length > 0 ? (
          <button onClick={onReview} className="min-h-16 w-full rounded-pill bg-trail px-6 text-[19px] font-extrabold text-trail-ink">
            Review {plural(due.length, 'question')}
          </button>
        ) : (
          <p className="text-[17px]">{waiting && next ? `Nothing for today. ${plural(waiting, 'question')} will come back, the first on ${dayName(next)}.` : 'Nothing to review. A question that you miss comes back here the next day.'}</p>
        )}
        <p className="mt-2 text-[15px] text-soft">
          Missed questions come back after 1, 3, 7 and 14 days. {learned > 0 && `${plural(learned, 'question')} learned for good.`}
        </p>
      </section>
    </main>
  )
}
