import { useEffect, useState } from 'react'
import { hasKey, removeKey, savedModel, saveKey, saveModel } from '../lib/tutor'
import { MODELS, problemOf, PROBLEMS, type Model } from '../lib/tutor-text'
import { Check } from './icons'
import { Segments } from './llm-visuals'
import { PipSays } from './Pip'

/** Type the key once, see that it works, choose a speed, or take the key away. */
export function TutorSetup({ onReady }: { onReady?: () => void }) {
  const [ready, setReady] = useState<boolean | null>(null)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [news, setNews] = useState('')
  const [model, setModel] = useState(savedModel)

  useEffect(() => void hasKey().then(setReady, () => setReady(false)), [])

  async function save() {
    setBusy(true)
    setNews('')
    try {
      await saveKey(key)
      setReady(true)
      onReady?.()
    } catch (error) {
      const problem = problemOf(error)
      // The key may be fine and only the test failed, for example with no internet. Then it stays saved.
      const kept = problem !== 'BAD_KEY' && (await hasKey().catch(() => false))
      setReady(kept)
      setNews(kept ? `The key is saved, but the test did not work. ${PROBLEMS[problem]}` : PROBLEMS[problem])
    }
    setKey('')
    setBusy(false)
  }

  if (ready === null) return null
  return (
    <div className="flex flex-col gap-6">
      <PipSays mood={ready ? 'cheer' : 'wave'}>
        <p className="text-[18px] leading-snug font-semibold">{ready ? 'I am ready. Ask me anything about your lesson.' : 'I can answer your questions. First I need your NVIDIA key.'}</p>
      </PipSays>

      {ready ? (
        <>
          <p className="flex items-start gap-2 text-[17px]"><span className="text-good"><Check /></span>Your key is locked on this phone. The app cannot show it again.</p>
          {onReady && <button onClick={onReady} className="min-h-15 rounded-pill bg-trail text-[18px] font-bold text-trail-ink">Start the chat</button>}
          <div>
            <h2 className="mb-2 text-[17px] font-bold">Answers</h2>
            <Segments
              label="Answers"
              options={(Object.keys(MODELS) as Model[]).map((id) => ({ id, name: MODELS[id].name }))}
              value={model}
              onPick={(id) => {
                saveModel(id)
                setModel(id)
              }}
            />
            <p className="mt-2 text-[15px] text-soft">"Smarter" uses a bigger model. It can be slower. If NVIDIA has not opened a model for your key, another one answers. You always see which one.</p>
          </div>
        </>
      ) : (
        <>
          <ol className="flex list-decimal flex-col gap-1.5 pl-6 text-[17px]">
            <li>Open <strong className="select-text">build.nvidia.com</strong> on your phone and sign in.</li>
            <li>Make an API key and copy it.</li>
            <li>Paste it here.</li>
          </ol>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-2 text-[17px] font-bold">
              Your NVIDIA key
              <input
                type="password"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="nvapi-..."
                className="min-h-14 w-full rounded-well border-2 border-line bg-well px-4 font-mono text-[17px] font-normal select-text placeholder:text-soft"
              />
            </label>
            <button disabled={busy || key.trim().length < 10} className="min-h-15 rounded-pill bg-trail text-[18px] font-bold text-trail-ink disabled:bg-lift disabled:text-soft">
              {busy ? 'Trying the key...' : 'Save and test'}
            </button>
          </form>
        </>
      )}
      <p role="alert" className={`text-[17px] font-semibold text-bad ${news ? '' : 'hidden'}`}>{news}</p>

      <section className="rounded-well bg-well p-4 text-[16px]">
        <h2 className="mb-1.5 font-bold">What NVIDIA gets</h2>
        <p>Your question, this chat and the lesson text. Not your progress. NVIDIA logs it and may use it to improve its AI. So never type passwords, work secrets or personal data.</p>
        <p className="mt-2 text-soft">The free key is for trying things out, and it has limits.</p>
      </section>

      {ready && (
        <button
          onClick={() =>
            void removeKey().then(() => {
              setReady(false)
              setNews('')
            })
          }
          className="min-h-13 rounded-pill border-2 border-line px-5 font-bold"
        >
          Remove the key from this phone
        </button>
      )}
    </div>
  )
}
