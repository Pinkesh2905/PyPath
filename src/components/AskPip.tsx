import { memo, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { Lesson } from '../content/schema'
import { useBack } from '../lib/back'
import { exerciseOn, type Card } from '../lib/cards'
import { askPip, hasKey, removeKey } from '../lib/tutor'
import { sparks } from '../lib/motion'
import { blocksOf, firstWords, problemOf, PROBLEMS, QUESTION_MAX, wordCount, type Message, type Problem } from '../lib/tutor-text'
import { CodeBlock } from './Code'
import { Close, Send, Stop } from './icons'
import { Rich } from './Rich'
import { TutorSetup } from './TutorSetup'
import { TutorStage, type Teaching } from './TutorStage'

const MY_ANSWER = 'My answer: '
const GOT_IT = 'Got it!'

function ideasFor(card: Card, taught: boolean) {
  if (taught) return [GOT_IT, 'Explain it more simply', card === 'interview' ? 'Check my answer' : 'Quiz me on this']
  if (exerciseOn(card) >= 0) return ['Give me a hint', 'Explain the question', 'Give me a similar one']
  if (card === 'inside') return ['Why is this step needed?', 'Explain it more simply', 'Quiz me on this']
  if (card === 'interview') return ['Check my answer', 'Ask me a harder question', 'What mistakes do people make?']
  return ['Explain it more simply', 'Give me a real-life example', 'Quiz me on this']
}

/** Every new word lands in violet and cools down to normal text. */
function Landing({ children }: { children: string }) {
  return children.split('`').map((part, i) =>
    i % 2 ? <Rich key={i}>{`\`${part}\``}</Rich> : part.split(/(?<=\s)/).map((word, k) => <span key={`${i}-${k}`} className="land">{word}</span>),
  )
}

/** What Pip writes on the board. */
const Answer = memo(function Answer({ text, by }: { text: string; by?: string }) {
  return (
    <div className="board relative flex flex-col gap-3 rounded-page bg-page px-5 py-5 select-text">
      {blocksOf(text).map((block, i) => (block.kind === 'code' ? <CodeBlock key={i} code={block.text} /> : <p key={i} className="text-[18px] leading-[1.55] whitespace-pre-line"><Landing>{block.text}</Landing></p>))}
      {by && <p className="appear text-[14px] text-soft">Answered by {by}</p>}
    </div>
  )
})

type Props = { lesson: Lesson; card: Card; chat: Message[]; setChat: Dispatch<SetStateAction<Message[]>>; onClose: () => void }

/** A chat with the tutor about the open lesson. It lies on top of the lesson and forgets everything when the lesson closes. */
export function AskPip({ lesson, card, chat, setChat, onClose }: Props) {
  const [ready, setReady] = useState<boolean | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const running = useRef<{ stop: () => void } | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const atEnd = useRef(true)
  const last = chat.at(-1)
  const written = last?.role === 'assistant' ? wordCount(last.text) : 0
  /** Words of the last answer that are on the board. The network sends them in lumps. Pip writes them evenly. */
  const [shown, setShown] = useState(written)
  const [happy, setHappy] = useState(false)
  const teaching = busy || shown < written
  useBack(onClose)

  useEffect(() => void hasKey().then(setReady, () => setReady(false)), [])
  useEffect(() => () => running.current?.stop(), [])
  // Follow the answer, but not when the learner scrolled up to read.
  useEffect(() => {
    if (atEnd.current) list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [chat, shown, problem, ready])
  const behind = shown < written
  const goal = useRef(written)
  goal.current = written
  useEffect(() => {
    if (!behind) return
    // A small wait for each word. With many words waiting, Pip writes faster.
    // New text must not restart this clock, or a fast model would keep the board empty.
    const clock = setInterval(() => setShown((now) => Math.min(goal.current, now + Math.max(1, Math.ceil((goal.current - now) / 24)))), 45)
    return () => clearInterval(clock)
  }, [behind])

  /** `asked` ends with a question of the learner. */
  async function run(asked: Message[]) {
    atEnd.current = true
    setProblem(null)
    setHappy(false)
    setShown(0)
    setBusy(true)
    setChat(asked)
    let answer = ''
    let wasStopped = false
    const question = askPip(lesson, card, asked, (words, by) => {
      if (wasStopped) return
      answer += words
      setChat([...asked, { role: 'assistant', text: answer, by }])
    })
    running.current = {
      stop: () => {
        wasStopped = true
        question.stop()
      },
    }
    try {
      const any = await question.done
      if (!any && !wasStopped) setProblem('EMPTY')
    } catch (error) {
      const why = problemOf(error)
      if (why === 'NO_KEY') setReady(false)
      setProblem(why)
    }
    running.current = null
    setBusy(false)
  }

  function stop() {
    running.current?.stop()
    // Pip puts the pen down here. Words that are not on the board yet are left out.
    if (last?.role === 'assistant') setChat([...chat.slice(0, -1), ...(shown ? [{ ...last, text: firstWords(last.text, shown) }] : [])])
  }

  function send(text: string) {
    const question = text.trim()
    if (!question || teaching) return
    setDraft('')
    // A question that got no answer is replaced by the new one.
    void run([...(chat.at(-1)?.role === 'user' ? chat.slice(0, -1) : chat), { role: 'user', text: question }])
  }

  function pick(idea: string, button: HTMLElement) {
    if (idea === GOT_IT) {
      sparks(button, 22)
      return setHappy(true)
    }
    if (idea !== 'Check my answer') return send(idea)
    setDraft(MY_ANSWER)
    box.current?.focus()
  }

  const state: Teaching = problem && !busy ? 'stuck' : busy && last?.role === 'user' ? 'reading' : teaching ? 'writing' : happy ? 'happy' : draft ? 'listening' : last?.role === 'assistant' ? 'done' : 'ready'
  const hello = card === 'interview' ? 'Tell me your interview answer. I will help you make it better.' : exerciseOn(card) >= 0 ? 'I can see your exercise. Want a hint? I will not give the answer away.' : 'I can see your card. What is not clear yet? No question is too small.'
  return (
    <div role="dialog" aria-modal="true" aria-label="Ask Pip" className="portal fixed inset-0 z-10 flex flex-col bg-ground pt-[env(safe-area-inset-top)]">
      <header className="flex items-center gap-2 py-2 pr-5 pl-2">
        <button onClick={onClose} aria-label="Close chat" className="grid size-12 place-items-center rounded-pill"><Close /></button>
        <div className="min-w-0 flex-1">
          <h1 className="text-[18px] leading-tight font-extrabold">Ask Pip</h1>
          <p className="truncate text-[15px] text-soft">{lesson.title}</p>
        </div>
      </header>
      {ready && <TutorStage state={state} question={chat.findLast((m) => m.role === 'user')?.text ?? ''} written={shown} />}

      <div
        ref={list}
        onScroll={(e) => {
          const { scrollHeight, scrollTop, clientHeight } = e.currentTarget
          atEnd.current = scrollHeight - scrollTop - clientHeight < 60
        }}
        className="page-scroll flex min-h-0 flex-1 flex-col gap-5 px-5 pt-3 pb-5"
      >
        {ready === false && <TutorSetup onReady={() => setReady(true)} />}
        {ready && (
          <>
            {chat.length === 0 && <Answer text={hello} />}
            {chat.map((m, i) =>
              m.role === 'user' ? (
                <p key={i} className="appear ml-10 self-end rounded-well bg-trail px-4 py-3 text-[18px] leading-snug font-medium whitespace-pre-line text-trail-ink select-text">{m.text}</p>
              ) : (
                <Answer key={i} text={i === chat.length - 1 ? firstWords(m.text, Math.max(1, shown)) : m.text} by={i === chat.length - 1 && teaching ? undefined : m.by} />
              ),
            )}
            {problem && !busy && (
              <div role="alert" className="flex flex-col gap-3 rounded-well border-2 border-bad p-4">
                <p className="text-[17px]">{PROBLEMS[problem]}</p>
                {problem === 'BAD_KEY' ? (
                  <button onClick={() => void removeKey().then(() => { setProblem(null); setReady(false) })} className="min-h-12 rounded-pill bg-lift px-5 font-bold text-trail">Change the key</button>
                ) : (
                  <button onClick={() => void run(chat.at(-1)?.role === 'assistant' ? chat.slice(0, -1) : chat)} className="min-h-12 rounded-pill bg-lift px-5 font-bold text-trail">Try again</button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {ready && (
        <div className="rounded-t-page bg-page pt-3 pb-[calc(env(safe-area-inset-bottom)+10px)]">
          {!teaching && !draft && (
            <div role="group" aria-label="Ideas" className="chips flex gap-2 px-4 pb-3">
              {ideasFor(card, last?.role === 'assistant' && !happy).map((idea) => (
                <button key={idea} onClick={(e) => pick(idea, e.currentTarget)} className="min-h-12 shrink-0 rounded-pill bg-lift px-4 text-[16px] font-bold">{idea}</button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(draft)
            }}
            className="flex items-end gap-2 px-4"
          >
            <textarea
              ref={box}
              aria-label="Your question"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={QUESTION_MAX}
              rows={Math.min(5, Math.max(1, Math.ceil(draft.length / 28), draft.split('\n').length))}
              placeholder="Type a question"
              className="min-h-14 flex-1 resize-none rounded-well border-2 border-line bg-well px-4 py-3 text-[18px] leading-[1.45] select-text placeholder:text-soft"
            />
            {teaching ? (
              <button type="button" onClick={stop} aria-label="Stop the answer" className="grid size-14 shrink-0 place-items-center rounded-pill bg-lift text-trail"><Stop /></button>
            ) : (
              <button disabled={!draft.trim()} aria-label="Send" className="grid size-14 shrink-0 place-items-center rounded-pill bg-trail text-trail-ink disabled:bg-lift disabled:text-soft"><Send /></button>
            )}
          </form>
          <p className="px-5 pt-2 text-[14px] text-soft">AI can be wrong. If it differs from the lesson, trust the lesson.</p>
        </div>
      )}
    </div>
  )
}
