import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { Lesson } from '../content/schema'
import { useBack } from '../lib/back'
import { askPip, hasKey, removeKey } from '../lib/tutor'
import { blocksOf, problemOf, PROBLEMS, QUESTION_MAX, type Message, type Problem } from '../lib/tutor-text'
import { CodeBlock } from './Code'
import { Close, Send, Stop } from './icons'
import { Pip, PipSays } from './Pip'
import { Rich } from './Rich'
import { TutorSetup } from './TutorSetup'

const MY_ANSWER = 'My answer: '

function ideasFor(card: number) {
  if (card >= 4 && card <= 6) return ['Give me a hint', 'Explain the question', 'Give me a similar one']
  if (card === 8) return ['Check my answer', 'Ask me a harder question', 'What mistakes do people make?']
  return ['Explain it more simply', 'Give me a real-life example', 'Quiz me on this']
}

function Answer({ text, by }: { text: string; by?: string }) {
  return (
    <div className="flex flex-col gap-3 select-text">
      {blocksOf(text).map((block, i) => (block.kind === 'code' ? <CodeBlock key={i} code={block.text} /> : <p key={i} className="text-[18px] leading-[1.55] whitespace-pre-line"><Rich>{block.text}</Rich></p>))}
      {by && <p className="text-[14px] text-soft">Answered by {by}</p>}
    </div>
  )
}

type Props = { lesson: Lesson; card: number; chat: Message[]; setChat: Dispatch<SetStateAction<Message[]>>; onClose: () => void }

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
  useBack(onClose)

  useEffect(() => void hasKey().then(setReady, () => setReady(false)), [])
  useEffect(() => () => running.current?.stop(), [])
  // Follow the answer, but not when the learner scrolled up to read.
  useEffect(() => {
    if (atEnd.current) list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [chat, problem, ready])

  /** `asked` ends with a question of the learner. */
  async function run(asked: Message[]) {
    atEnd.current = true
    setProblem(null)
    setBusy(true)
    setChat(asked)
    let answer = ''
    let wasStopped = false
    const question = askPip(lesson, card, asked, (words, by) => {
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

  function send(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setDraft('')
    // A question that got no answer is replaced by the new one.
    void run([...(chat.at(-1)?.role === 'user' ? chat.slice(0, -1) : chat), { role: 'user', text: question }])
  }

  function pick(idea: string) {
    if (idea !== 'Check my answer') return send(idea)
    setDraft(MY_ANSWER)
    box.current?.focus()
  }

  const waiting = busy && chat.at(-1)?.role === 'user'
  return (
    <div role="dialog" aria-modal="true" aria-label="Ask Pip" className="appear fixed inset-0 z-10 flex flex-col bg-ground pt-[env(safe-area-inset-top)]">
      <header className="flex items-center gap-2 py-2 pr-5 pl-2">
        <button onClick={onClose} aria-label="Close chat" className="grid size-12 place-items-center rounded-pill"><Close /></button>
        <div className="min-w-0 flex-1">
          <h1 className="text-[18px] leading-tight font-extrabold">Ask Pip</h1>
          <p className="truncate text-[15px] text-soft">{lesson.title}</p>
        </div>
      </header>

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
            {chat.length === 0 && (
              <PipSays mood="wave">
                <p className="text-[18px] leading-snug font-semibold">{card === 8 ? 'Tell me your interview answer. I will help you make it better.' : 'What is not clear yet? No question is too small.'}</p>
              </PipSays>
            )}
            {chat.map((m, i) =>
              m.role === 'user' ? (
                <p key={i} className="ml-10 self-end rounded-well bg-trail px-4 py-3 text-[18px] leading-snug font-medium whitespace-pre-line text-trail-ink select-text">{m.text}</p>
              ) : (
                <Answer key={i} text={m.text} by={m.by} />
              ),
            )}
            {waiting && (
              <div role="status" className="flex items-end gap-3 text-soft"><Pip mood="think" size={56} /><p className="pb-3">Thinking...</p></div>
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
          {!busy && !draft && (
            <div role="group" aria-label="Ideas" className="chips flex gap-2 px-4 pb-3">
              {ideasFor(card).map((idea) => (
                <button key={idea} onClick={() => pick(idea)} className="min-h-12 shrink-0 rounded-pill bg-lift px-4 text-[16px] font-bold">{idea}</button>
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
            {busy ? (
              <button type="button" onClick={() => running.current?.stop()} aria-label="Stop the answer" className="grid size-14 shrink-0 place-items-center rounded-pill bg-lift text-trail"><Stop /></button>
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
