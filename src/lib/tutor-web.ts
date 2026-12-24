import { WebPlugin } from '@capacitor/core'
import type { TutorPlugin } from './tutor'

/** For the laptop browser only, to look at the screens. It never talks to NVIDIA and it forgets the key at once. */
const SAMPLE = `This is a sample answer for the laptop. The real tutor works on the phone.

Think of a **waiter** who writes your order one word at a time. The kitchen sees \`tea\` first, then \`with milk\`.

\`\`\`python
for word in ["tea", "with", "milk"]:
    print(word)
\`\`\`

- Each word is one step.
- The next word depends on the words before it.`

export class TutorWeb extends WebPlugin implements TutorPlugin {
  private key = sessionStorage.getItem('sample-key') === 'yes'
  private stopped = new Set<string>()

  async status() {
    return { hasKey: this.key }
  }
  async saveKey({ key }: { key: string }) {
    if (key.trim().length < 10) throw Object.assign(new Error('Not a key'), { code: 'BAD_KEY' })
    this.key = true
    sessionStorage.setItem('sample-key', 'yes')
  }
  async removeKey() {
    this.key = false
    sessionStorage.removeItem('sample-key')
  }
  async ask({ id, body }: { id: string; body: string }) {
    // Type "no ultra" to see another model take over.
    if (body.includes('no ultra') && body.includes('ultra-550b')) throw Object.assign(new Error('Closed'), { code: 'NO_MODEL' })
    const problem = /problem:([A-Z_]+)/.exec(body)?.[1] // Type "problem:LIMIT" to see that message.
    if (problem) throw Object.assign(new Error(problem), { code: problem })
    await new Promise((r) => setTimeout(r, 1500)) // A real model also needs a moment.
    for (const piece of SAMPLE.match(/\S+\s*/g)!) {
      if (this.stopped.has(id)) return
      await new Promise((r) => setTimeout(r, 25))
      this.notifyListeners('line', { id, line: `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}` })
    }
    this.notifyListeners('line', { id, line: 'data: [DONE]' })
  }
  async stop({ id }: { id: string }) {
    this.stopped.add(id)
  }
}
