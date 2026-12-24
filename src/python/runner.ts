import type { PythonError } from './harness'
import type { FromWorker, ToWorker } from './worker'

export const TIME_LIMIT_MS = 5000

export type RunResult =
  | { status: 'ok'; output: string; truncated: boolean }
  | { status: 'error'; output: string; truncated: boolean; error: PythonError }
  | { status: 'timeout'; output: string }
  | { status: 'crashed'; output: string }
  | { status: 'unavailable'; output: string }

type Job = {
  id: number
  output: string
  onOutput: (output: string) => void
  finish: (result: RunResult) => void
}

/**
 * Runs Python in a Web Worker. A busy worker cannot be asked to stop, so when code runs too long we
 * end the whole worker and start a new one.
 */
class PythonRunner {
  private worker: Worker | null = null
  private ready: Promise<boolean> | null = null
  private job: Job | null = null
  private nextId = 1

  /** Load Python early, so the first Run feels quick. Resolves to false if it cannot load. */
  prepare(): Promise<boolean> {
    if (this.ready) return this.ready
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    this.worker = worker
    this.ready = new Promise((resolve) => {
      const fail = () => {
        if (this.worker !== worker) return
        this.reset()
        resolve(false)
      }
      worker.onerror = fail
      worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
        if (data.type === 'ready') resolve(true)
        else if (data.type === 'load-failed') {
          console.error('Python could not load:', data.message)
          fail()
        } else this.handle(data)
      }
    })
    return this.ready
  }

  async run(code: string, onOutput: (output: string) => void = () => {}): Promise<RunResult> {
    if (this.job) throw new Error('Python is already running')
    return new Promise((resolve) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const job: Job = {
        id: this.nextId++,
        output: '',
        onOutput,
        finish: (result) => {
          clearTimeout(timer)
          if (this.job === job) this.job = null
          resolve(result)
        },
      }
      this.job = job
      void this.prepare().then((ok) => {
        if (this.job !== job) return
        if (!ok || !this.worker) return job.finish({ status: 'unavailable', output: '' })
        // The clock starts only when Python is loaded, so a slow phone does not lose time.
        timer = setTimeout(() => {
          this.restart()
          job.finish({ status: 'timeout', output: job.output })
        }, TIME_LIMIT_MS)
        this.worker.postMessage({ type: 'run', id: job.id, code } satisfies ToWorker)
      })
    })
  }

  /** Stop the running code now, for example when the learner leaves the lesson. */
  stop() {
    const job = this.job
    if (!job) return
    this.restart()
    job.finish({ status: 'timeout', output: job.output })
  }

  private handle(data: Exclude<FromWorker, { type: 'ready' } | { type: 'load-failed' }>) {
    const job = this.job
    if (!job || job.id !== data.id) return
    if (data.type === 'output') {
      job.output += data.text
      job.onOutput(job.output)
    } else if (data.type === 'crashed') {
      this.restart()
      job.finish({ status: 'crashed', output: job.output })
    } else {
      const { error, truncated } = data.result
      job.finish(
        error
          ? { status: 'error', output: job.output, truncated, error }
          : { status: 'ok', output: job.output, truncated },
      )
    }
  }

  private reset() {
    this.worker?.terminate()
    this.worker = null
    this.ready = null
  }

  private restart() {
    this.reset()
    void this.prepare()
  }
}

export const python = new PythonRunner()
