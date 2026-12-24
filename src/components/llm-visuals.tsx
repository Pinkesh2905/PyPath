import { AnimatePresence, motion } from 'motion/react'
import { useId, useMemo, useState } from 'react'
import type { Visual } from '../content/schema'
import { cosine, fuse, mergeStages, monthlyCost, searchChunks, softmax } from '../lib/llm'
import { Check } from './icons'
import { settle } from './objects'
import { Rich } from './Rich'

type Props<K extends Visual['kind']> = { visual: Extract<Visual, { kind: K }> }

const Note = ({ children }: { children: string }) => <p className="text-[15px] text-soft">{children}</p>
const action = 'min-h-13 rounded-pill bg-lift px-5 font-bold text-trail'

function Say({ children, lines = 3 }: { children: string; lines?: number }) {
  return (
    <p className="text-[17px]" style={{ minHeight: `${lines * 1.5}em` }} aria-live="polite">
      <Rich>{children}</Rich>
    </p>
  )
}

/** A row of choices where exactly one is on. */
export function Segments<T extends string | number>({ label, options, value, onPick }: { label: string; options: { id: T; name: string }[]; value: T; onPick: (id: T) => void }) {
  const name = useId()
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-pill bg-well p-1">
      {options.map((option) => (
        <button key={option.id} aria-pressed={option.id === value} onClick={() => onPick(option.id)} className={`relative min-h-12 flex-1 rounded-pill px-2 text-[16px] font-bold ${option.id === value ? 'text-trail' : 'text-soft'}`}>
          {option.id === value && <motion.span layoutId={name} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-pill bg-lift" />}
          <span className="relative">{option.name}</span>
        </button>
      ))}
    </div>
  )
}

function ChanceBar({ name, part, max = 1 }: { name: string; part: number; max?: number }) {
  return (
    <div className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3 text-[16px]">
      <span className="font-semibold">{name}</span>
      <span className="h-3.5 overflow-hidden rounded-pill bg-well">
        <span className="block h-full origin-left rounded-pill bg-trail" style={{ transform: `scaleX(${Math.max(0.012, part / max)})`, transition: 'transform 220ms var(--ease-settle)' }} />
      </span>
      <span className="text-right font-mono text-[15px] tabular-nums">{Math.round(part * 100)}%</span>
    </div>
  )
}

export function NextToken({ visual }: Props<'next-token'>) {
  const [picked, setPicked] = useState<{ text: string; chance: number }[]>([])
  const choices = visual.steps[picked.length]
  const odds = picked.reduce((all, p) => all * (p.chance / 100), 1) * 100
  return (
    <div className="flex flex-col gap-4">
      <p className="min-h-28 rounded-well bg-well p-4 text-[21px] leading-normal font-semibold" aria-live="polite">
        {visual.start}{' '}
        {picked.map((p, i) => (
          <motion.span key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={settle} className="mr-1.5 inline-block rounded-[5px] bg-lift px-1.5 text-trail">
            {p.text}
          </motion.span>
        ))}
        {choices && <span className="inline-block h-[1.1em] w-[3px] translate-y-1 bg-trail" />}
      </p>
      {choices ? (
        <div className="flex flex-col gap-2">
          {choices.map((choice) => (
            <button key={choice.text} onClick={() => setPicked([...picked, choice])} className="relative flex min-h-14 items-center overflow-hidden rounded-well border-2 border-line px-4 text-left text-[18px] font-bold">
              <span className="absolute inset-y-0 left-0 bg-lift" style={{ width: `${choice.chance}%` }} />
              <span className="relative flex-1">{choice.text}</span>
              <span className="relative font-mono text-[16px] tabular-nums">{choice.chance}%</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="appear flex flex-col gap-4">
          <p className="text-[17px]">
            Chance of exactly this sentence: <strong className="font-mono text-trail">{odds < 1 ? odds.toFixed(2) : Math.round(odds)}%</strong>
          </p>
          <Say>{visual.say}</Say>
          <button onClick={() => setPicked([])} className={action}>
            Write another one
          </button>
        </div>
      )}
      <Note>Simulated. The chances are made up, and one step here can be two words.</Note>
    </div>
  )
}

export function MergeTokens({ visual }: Props<'merge-tokens'>) {
  const stages = useMemo(() => mergeStages(visual.words, visual.merges), [visual])
  const [at, setAt] = useState(0)
  const { tokens, joined } = stages[at]!
  const last = at === stages.length - 1
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-40 flex-wrap content-start gap-x-4 gap-y-2.5 rounded-well bg-well p-4">
        {tokens.map((word, w) => (
          <span key={w} className="flex gap-0.5">
            {word.map((token, i) => (
              <span key={i} className={`rounded-[4px] px-1.5 py-0.5 font-mono text-[18px] font-semibold ${token === joined ? 'bg-trail text-trail-ink' : 'bg-lift'}`}>
                {token}
              </span>
            ))}
          </span>
        ))}
      </div>
      <p className="flex justify-between text-[17px]">
        <span>{joined ? <>Joined: <strong className="font-mono text-trail">{joined}</strong></> : 'Only letters so far'}</span>
        <strong className="tabular-nums">{tokens.flat().length} tokens</strong>
      </p>
      <Say>{at === 0 ? visual.say.start : last ? visual.say.end : visual.say.middle}</Say>
      <button onClick={() => setAt(last ? 0 : at + 1)} className={action}>
        {last ? 'Start again' : 'Join the most common pair'}
      </button>
      <Note>A real method (BPE) on a very small text.</Note>
    </div>
  )
}

const M = 300
export function MeaningMap({ visual }: Props<'meaning-map'>) {
  const [q, setQ] = useState(0)
  const query = visual.queries[q]!
  const ranked = visual.points.map((p) => ({ ...p, score: cosine(query.at, p.at) })).sort((a, b) => b.score - a.score)
  const top = ranked.slice(0, visual.top)
  const xy = ([x, y]: readonly [number, number]) => [14 + x * (M - 128), 172 - y * 152] as const
  // Only the direction counts, so the arrow is short and never hides a label.
  const long = Math.hypot(...query.at) / 0.6
  const [qx, qy] = xy([query.at[0] / long, query.at[1] / long])
  return (
    <div className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${M} 186`} className="w-full rounded-well bg-well" role="img" aria-label={`Closest to ${query.text}: ${top.map((t) => t.text).join(', ')}`}>
        {top.map((t) => {
          const [x, y] = xy(t.at)
          return <line key={t.text} x1="14" y1="172" x2={x} y2={y} stroke="var(--color-line)" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" />
        })}
        <motion.line x1="14" y1="172" animate={{ x2: qx, y2: qy }} initial={false} transition={settle} stroke="var(--color-trail)" strokeWidth="3.5" strokeLinecap="round" />
        <motion.circle animate={{ cx: qx, cy: qy }} initial={false} transition={settle} r="6" fill="var(--color-trail)" />
        {visual.points.map((p) => {
          const [x, y] = xy(p.at)
          const hit = top.some((t) => t.text === p.text)
          return (
            <g key={p.text} fill={hit ? 'var(--color-ink)' : 'var(--color-line)'}>
              <circle cx={x} cy={y} r="4.5" />
              <text x={x + 8} y={y + 4} fontSize="12.5" fontWeight={hit ? 700 : 500} fill={hit ? 'var(--color-ink)' : 'var(--color-soft)'}>
                {p.text}
                {hit && ` ${cosine(query.at, p.at).toFixed(2)}`}
              </text>
            </g>
          )
        })}
      </svg>
      <Say>{query.say}</Say>
      <div className="flex flex-col gap-1.5">
        {visual.queries.map((item, i) => (
          <button key={item.text} aria-pressed={i === q} onClick={() => setQ(i)} className={`min-h-12 rounded-well border-2 px-4 text-left text-[17px] font-semibold ${i === q ? 'border-trail bg-lift' : 'border-line'}`}>
            {item.text}
          </button>
        ))}
      </div>
      <Note>Made-up places. Real embeddings have hundreds of numbers or more.</Note>
    </div>
  )
}

export function Attention({ visual }: Props<'attention'>) {
  const [at, setAt] = useState(0)
  const look = visual.looks[at]!
  const max = Math.max(...look.weights)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex min-h-44 flex-wrap content-center gap-x-1.5 gap-y-6 rounded-well bg-well px-3 py-5">
        {visual.words.map((word, i) => {
          const which = visual.looks.findIndex((l) => l.from === i)
          const strength = look.weights[i]! / max
          return (
            <span key={i} className="relative flex flex-col items-center">
              {which >= 0 ? (
                <button
                  onClick={() => setAt(which)}
                  aria-pressed={which === at}
                  className={`min-h-12 rounded-chip border-2 px-2.5 text-[18px] font-bold ${which === at ? 'border-trail bg-lift text-trail' : 'border-line'}`}
                >
                  {word}
                </button>
              ) : (
                <span className="flex min-h-12 items-center px-1 text-[18px] font-semibold">{word}</span>
              )}
              <span className="absolute -bottom-2.5 h-1.5 w-full rounded-pill bg-trail" style={{ transform: `scaleX(${strength})`, opacity: 0.35 + strength * 0.65, transition: 'transform 260ms var(--ease-settle)' }} />
              <span className="sr-only">{Math.round(look.weights[i]! * 100)} percent</span>
            </span>
          )
        })}
      </div>
      <Say>{look.say}</Say>
      <Note>Tap a word with a border. A longer line means more attention. These weights are made up.</Note>
    </div>
  )
}

export function Temperature({ visual }: Props<'temperature'>) {
  const [t, setT] = useState(1)
  const [draws, setDraws] = useState<string[]>([])
  const chances = softmax(visual.options.map((o) => o.score), t)
  function draw() {
    let left = Math.random()
    const i = chances.findIndex((c) => (left -= c) < 0)
    setDraws([...draws, visual.options[i === -1 ? 0 : i]!.text].slice(-8))
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-well bg-well px-4 py-3 text-[19px] font-semibold">
        {visual.start} <span className="text-trail">{draws.at(-1) ?? '...'}</span>
        <span className="block min-h-6 text-[15px] font-normal text-soft" aria-live="polite">
          {draws.length > 0 ? `Your picks: ${draws.join(', ')}` : 'No picks yet'}
        </span>
      </p>
      <div className="flex flex-col gap-1.5">
        {visual.options.map((o, i) => <ChanceBar key={o.text} name={o.text} part={chances[i]!} />)}
      </div>
      <label className="text-[17px] font-bold">
        Temperature {t.toFixed(1)}
        <input
          type="range"
          min={0.1}
          max={3}
          step={0.1}
          value={t}
          onChange={(e) => {
            setT(Number(e.target.value))
            setDraws([])
          }}
        />
      </label>
      <Say lines={2}>{t < 0.6 ? visual.say.low : t > 1.6 ? visual.say.high : visual.say.middle}</Say>
      <button onClick={draw} className={action}>
        Pick a word
      </button>
      <Note>Made-up scores. The maths (softmax) is real.</Note>
    </div>
  )
}

export function Chunker({ visual }: Props<'chunker'>) {
  const { sizes, say } = visual
  const [pick, setPick] = useState(0)
  const [overlap, setOverlap] = useState(0)
  const size = sizes[pick]!
  const { words, chunks, found, state } = searchChunks(visual.text, visual.question, visual.answer, size, Math.floor(size * overlap))
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[17px] leading-snug" aria-live="polite">
        {visual.question}
        <strong className={`mt-0.5 block ${state === 'good' ? 'text-good' : 'text-bad'}`}>
          {{ cut: 'The answer is cut', good: 'Found the full answer', big: 'Found it, with a lot of noise' }[state]}
        </strong>
      </p>
      <p className="rounded-well bg-well p-3 text-[14px] leading-[1.6]">
        {words.map((word, i) => {
          const starts = i > 0 && chunks.some((c) => c.from === i)
          const inside = i >= found.from && i < found.to
          return (
            <span key={i}>
              {starts && <span className="mx-1 inline-block h-[1.1em] w-[3px] translate-y-0.5 rounded-pill bg-line" />}
              <span className={inside ? 'bg-trail py-0.5 font-semibold text-trail-ink' : 'text-soft'}>{word} </span>
            </span>
          )
        })}
      </p>
      <label className="text-[17px] font-bold">
        {size} words in a chunk, {chunks.length} {chunks.length === 1 ? 'chunk' : 'chunks'}
        <input type="range" min={0} max={sizes.length - 1} value={pick} onChange={(e) => setPick(Number(e.target.value))} />
      </label>
      <Segments label="Overlap" options={[{ id: 0, name: 'No overlap' }, { id: 0.25, name: '25% overlap' }]} value={overlap} onPick={setOverlap} />
      <Say>{say[state]}</Say>
      <Note>The painted part is the chunk that a small keyword search picks.</Note>
    </div>
  )
}

export function RankFusion({ visual }: Props<'rank-fusion'>) {
  const [mode, setMode] = useState<'keyword' | 'vector' | 'both'>('keyword')
  const order = mode === 'both' ? fuse([visual.keyword, visual.vector]) : visual[mode]
  const shown = order.slice(0, 3).map((id) => visual.docs.find((d) => d.id === id)!)
  const useful = shown.filter((d) => d.useful).length
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-well bg-well px-4 py-3 text-[18px] font-semibold">{visual.query}</p>
      <Segments label="Kind of search" options={[{ id: 'keyword', name: 'Words' }, { id: 'vector', name: 'Meaning' }, { id: 'both', name: 'Both' }]} value={mode} onPick={setMode} />
      <ol className="flex min-h-52 flex-col gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((doc, i) => (
            <motion.li key={doc.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={settle} className={`flex min-h-15 items-center gap-3 rounded-well border-2 px-4 py-2 ${doc.useful ? 'border-good' : 'border-line text-soft'}`}>
              <span className="font-mono font-bold">{i + 1}</span>
              <span className="flex-1 text-[16px] leading-snug">{doc.text}</span>
              {doc.useful && <span className="text-good"><Check size={20} /></span>}
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <div className="text-[17px]" aria-live="polite">
        <strong className={`block ${mode === 'both' ? 'text-good' : ''}`}>{useful} useful in the top 3</strong>
        <Say>{visual.say[mode]}</Say>
      </div>
      <Note>A small sample. "Both" uses real rank fusion (RRF).</Note>
    </div>
  )
}

export function TokenBill({ visual }: Props<'token-bill'>) {
  const [n, setN] = useState(visual.start)
  const cost = (v: typeof n) => monthlyCost(v.calls, v.input, v.output, visual.inPrice, visual.outPrice)
  const row = (key: keyof typeof n, name: string, step: number) => (
    <label className="text-[16px] font-semibold">
      <span className="flex justify-between">
        {name} <span className="font-mono tabular-nums">{n[key].toLocaleString('en')}</span>
      </span>
      <input type="range" min={step} max={visual.max[key]} step={step} value={n[key]} onChange={(e) => setN({ ...n, [key]: Number(e.target.value) })} />
    </label>
  )
  const input = cost({ ...n, output: 0 })
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-well bg-well px-4 py-3">
        <p className="font-mono text-[34px] leading-tight font-bold text-trail tabular-nums">${Math.round(cost(n)).toLocaleString('en')}</p>
        <p className="text-[16px] text-soft">
          each month: ${Math.round(input).toLocaleString('en')} for input, ${Math.round(cost(n) - input).toLocaleString('en')} for output
        </p>
        <p className="mt-1 text-[14px] text-soft">{`Made-up prices for 1 million tokens: $${visual.inPrice} in, $${visual.outPrice} out.`}</p>
      </div>
      {row('calls', 'Questions each day', 100)}
      {row('input', 'Input tokens per question', 100)}
      {row('output', 'Output tokens per answer', 50)}
      <Say>{visual.say}</Say>
    </div>
  )
}
