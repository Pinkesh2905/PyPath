import { useEffect, useRef, useState } from 'react'
import { python, type RunResult } from '../python/runner'
import { CodeBlock, codeText } from './Code'
import { Play } from './icons'

function explain(result: RunResult): string | null {
  switch (result.status) {
    case 'ok':
      return result.output ? null : 'The code ran. It did not print anything.'
    case 'error': {
      const { type, message, line } = result.error
      return `${type}${line ? ` on line ${line}` : ''}: ${message}`
    }
    case 'timeout':
      return 'Stopped after 5 seconds. Is there a loop that never ends?'
    case 'crashed':
      return 'Python ran out of room and restarted. Try smaller numbers, then run again.'
    case 'unavailable':
      return 'Python could not start. Close PyPath and open it again. If that does not help, update Chrome and Android System WebView in the Play Store.'
  }
}

export function RunnableCode({ code }: { code: string }) {
  const [draft, setDraft] = useState(code)
  const [editing, setEditing] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'starting' | 'running'>('idle')
  const [output, setOutput] = useState('')
  const [result, setResult] = useState<RunResult | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const changed = draft !== code

  useEffect(() => {
    if (result) panel.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [result])

  async function run() {
    setEditing(false)
    setResult(null)
    setOutput('')
    setPhase('starting')
    await python.prepare()
    setPhase('running')
    const done = await python.run(draft, setOutput)
    setOutput(done.output)
    setResult(done)
    setPhase('idle')
  }

  const message = result && explain(result)
  const failed = result !== null && result.status !== 'ok'

  return (
    <div className="flex flex-col gap-3">
      {editing ? (
        <textarea
          aria-label="Python code"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={draft.split('\n').length + 1}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          autoFocus
          className={`${codeText} w-full resize-none rounded-well bg-well p-4 select-text`}
        />
      ) : (
        <CodeBlock code={draft} />
      )}

      <div className="flex gap-2">
        <button
          onClick={run}
          disabled={phase !== 'idle'}
          className="flex min-h-13 flex-1 items-center justify-center gap-2 rounded-pill bg-lift px-5 font-bold text-trail disabled:text-soft"
        >
          {phase === 'idle' && <Play size={20} />}
          {phase === 'idle' ? 'Run' : phase === 'starting' ? 'Starting Python…' : 'Running…'}
        </button>
        <button
          onClick={() => setEditing(!editing)}
          disabled={phase !== 'idle'}
          className="min-h-13 rounded-pill px-5 font-semibold text-ink disabled:text-soft"
        >
          {editing ? 'Done' : 'Edit'}
        </button>
        {changed && !editing && (
          <button
            onClick={() => {
              setDraft(code)
              setResult(null)
              setOutput('')
            }}
            disabled={phase !== 'idle'}
            className="min-h-13 rounded-pill px-3 font-semibold text-ink disabled:text-soft"
          >
            Reset
          </button>
        )}
      </div>

      <div ref={panel} aria-live="polite">
        {(output || message) && (
          <div className="appear rounded-well border-2 border-line px-4 py-3">
            {output && (
              <pre className={`${codeText} max-h-56 overflow-y-auto select-text`}>{output.replace(/\n$/, '')}</pre>
            )}
            {result && 'truncated' in result && result.truncated && (
              <p className="mt-1 text-[15px] text-soft">There was more output. PyPath shows only the first part.</p>
            )}
            {message && <p className={`text-[16px] ${output ? 'mt-2' : ''} ${failed ? 'text-bad' : 'text-soft'}`}>{message}</p>}
          </div>
        )}
      </div>
    </div>
  )
}
