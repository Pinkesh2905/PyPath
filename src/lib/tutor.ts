import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { Lesson } from '../content/schema'
import type { Card } from './cards'
import { firstOpen, requestBody, testBody, wordsIn, type Message, type Model } from './tutor-text'

/** The Android side: `TutorPlugin.java`. It keeps the key locked. The web side can never read it back. */
export interface TutorPlugin {
  status(): Promise<{ hasKey: boolean }>
  saveKey(options: { key: string }): Promise<void>
  removeKey(): Promise<void>
  ask(options: { id: string; body: string }): Promise<void>
  stop(options: { id: string }): Promise<void>
  addListener(name: 'line', on: (event: { id: string; line: string }) => void): Promise<PluginListenerHandle>
}

const phone = registerPlugin<TutorPlugin>('Tutor', { web: () => import('./tutor-web').then((m) => new m.TutorWeb()) })

const readers = new Map<string, (line: string) => void>()
let listening: Promise<unknown> | undefined

/** Sends one question. `onWords` gets the answer piece by piece, and the name of the model that writes it. */
function send(bodyFor: (modelId: string) => string, onWords: (words: string, by: string) => void) {
  const id = crypto.randomUUID()
  let stopped = false
  let by = ''
  const done = (async () => {
    listening ??= phone.addListener('line', ({ id, line }) => readers.get(id)?.(line))
    await listening
    let any = false
    readers.set(id, (line) => {
      const words = wordsIn(line)
      if (!words) return
      any = true
      onWords(words, by)
    })
    try {
      await firstOpen(
        savedModel(),
        (modelId, name) => {
          by = name
          return phone.ask({ id, body: bodyFor(modelId) })
        },
        () => stopped,
      )
    } finally {
      readers.delete(id)
    }
    return any
  })()
  return {
    done,
    stop: () => {
      stopped = true
      void phone.stop({ id })
    },
  }
}

export const hasKey = async () => (await phone.status()).hasKey
export const removeKey = () => phone.removeKey()

/** Saves the key and tries it. A key that NVIDIA refuses is not kept. */
export async function saveKey(key: string) {
  await phone.saveKey({ key })
  try {
    await send(testBody, () => {}).done
  } catch (error) {
    if ((error as { code?: string }).code === 'BAD_KEY') await phone.removeKey()
    throw error
  }
}

export const askPip = (lesson: Lesson, card: Card, chat: Message[], onWords: (words: string, by: string) => void) =>
  send((modelId) => requestBody(modelId, lesson, card, chat), onWords)

const MODEL = 'pypath-tutor-model'
export const savedModel = (): Model => (localStorage.getItem(MODEL) === 'smart' ? 'smart' : 'fast')
export const saveModel = (model: Model) => localStorage.setItem(MODEL, model)
