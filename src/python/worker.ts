/// <reference lib="webworker" />
import { HARNESS, MAX_OUTPUT_CHARS, type HarnessResult } from './harness'

export type ToWorker = { type: 'run'; id: number; code: string }
export type FromWorker =
  | { type: 'ready' }
  | { type: 'load-failed'; message: string }
  | { type: 'output'; id: number; text: string }
  | { type: 'done'; id: number; result: HarnessResult }
  | { type: 'crashed'; id: number; message: string }

const post = (message: FromWorker) => self.postMessage(message)
type Run = (code: string, emit: (text: string) => void, limit: number) => string

async function load(): Promise<Run> {
  const base = new URL('/pyodide/', self.location.origin).href
  const { loadPyodide } = (await import(/* @vite-ignore */ `${base}pyodide.mjs`)) as typeof import('pyodide')
  const pyodide = await loadPyodide({ indexURL: base })
  pyodide.runPython(HARNESS)
  return pyodide.globals.get('_pypath_run') as Run
}

const loading = load()
loading.then(
  () => post({ type: 'ready' }),
  (error: unknown) => post({ type: 'load-failed', message: String(error) }),
)

self.onmessage = async (event: MessageEvent<ToWorker>) => {
  const { id, code } = event.data
  try {
    const run = await loading
    const json = run(code, (text) => post({ type: 'output', id, text }), MAX_OUTPUT_CHARS)
    post({ type: 'done', id, result: JSON.parse(json) as HarnessResult })
  } catch (error) {
    // Python itself broke (for example, out of memory). The app starts a fresh worker.
    post({ type: 'crashed', id, message: String(error) })
  }
}
