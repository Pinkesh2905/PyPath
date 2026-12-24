import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { blocksOf, cardFacts, firstOpen, MODELS, problemOf, PROBLEMS, requestBody, testBody, wordsIn, type Message } from '../src/lib/tutor-text.ts'
import { cardsOf } from '../src/lib/cards.ts'
import { lessonFiles } from './lessons.ts'

const all = lessonFiles.map((l) => l.data)
const lesson = all.find((l) => l.id === 'llms-01-next-token')!
const say = (role: Message['role'], text: string): Message => ({ role, text })

describe('the request', () => {
  it('has the lesson, the card and the chat, and no slow thinking', () => {
    const body = JSON.parse(requestBody('some/model', lesson, 'analogy', [say('user', 'Why?')]))
    expect(body).toMatchObject({ model: 'some/model', stream: true, chat_template_kwargs: { enable_thinking: false } })
    expect(body.messages[0].role).toBe('system')
    expect(body.messages[0].content).toContain(lesson.idea.text)
    expect(body.messages.slice(1)).toEqual([{ role: 'user', content: 'Why?' }])
    expect(JSON.parse(testBody('some/model')).model).toBe('some/model')
  })
  it('keeps the last messages, begins with the learner and drops empty ones', () => {
    const long = Array.from({ length: 21 }, (_, i) => say(i % 2 ? 'assistant' : 'user', `m${i}`))
    const sent = JSON.parse(requestBody('some/model', lesson, 'analogy', [...long, say('assistant', ' '), say('user', 'last')])).messages.slice(1)
    expect(sent.length).toBeLessThanOrEqual(8)
    expect(sent[0].role).toBe('user')
    expect(sent.at(-1).content).toBe('last')
  })
  it.each(all.map((l) => [l.id, l] as const))('%s: every card has facts, and an exercise never tells the answer', (_, l) => {
    for (const card of cardsOf(l)) expect(cardFacts(l, card).length).toBeGreaterThan(20)
    l.exercises.forEach((e, i) => {
      const facts = cardFacts(l, `exercise-${(i + 1) as 1 | 2 | 3}`)
      expect(facts).toContain(e.question)
      if ('options' in e) for (const o of e.options) expect(facts).not.toContain(o.why)
      if ('lines' in e) expect(facts).not.toContain(e.lines.map((x) => x.text).join('\n'))
      expect(facts).not.toMatch(/undefined|\[object/)
    })
  })
})

describe('when a model is closed for this key', () => {
  const ids = MODELS.smart.list.map((m) => m.id)
  const fail = (code: string) => Promise.reject(Object.assign(new Error(code), { code }))
  const askWith = async (answer: (id: string) => Promise<string>, stopped?: () => boolean) => {
    const asked: string[] = []
    const result = await firstOpen('smart', (id) => (asked.push(id), answer(id)), stopped).catch(problemOf)
    return { asked, result }
  }
  it('the next one answers', async () => {
    expect(await askWith((id) => (id === ids[0] ? fail('NO_MODEL') : Promise.resolve('hi')))).toEqual({ asked: ids.slice(0, 2), result: 'hi' })
    expect(await askWith(() => fail('NO_MODEL'))).toEqual({ asked: ids, result: 'NO_MODEL' })
  })
  it('other problems, and Stop, end it at once', async () => {
    expect(await askWith(() => fail('LIMIT'))).toEqual({ asked: ids.slice(0, 1), result: 'LIMIT' })
    expect(await askWith(() => fail('BAD_KEY'))).toEqual({ asked: ids.slice(0, 1), result: 'BAD_KEY' })
    expect((await askWith(() => fail('NO_MODEL'), () => true)).asked).toEqual(ids.slice(0, 1))
  })
})

describe('the answer', () => {
  it('reads the words from each line', () => {
    expect(wordsIn('data: {"choices":[{"index":0,"delta":{"role":"assistant","content":"Hi"}}]}')).toBe('Hi')
    expect(wordsIn('data: {"choices":[{"delta":{"content":null,"reasoning_content":"hm"}}]}')).toBe('')
    for (const line of ['data: [DONE]', 'data: {"choices":[]}', 'data: {broken', ': ping', 'event: x', '']) expect(wordsIn(line)).toBe('')
  })
  it('splits text and code, also when it is not finished', () => {
    expect(blocksOf('## Look\n**Big** `x`\n- one\n* two\n```python\nprint(2 ** 3)\n```\nDone')).toEqual([
      { kind: 'text', text: 'Look\nBig `x`\n• one\n• two' },
      { kind: 'code', text: 'print(2 ** 3)' },
      { kind: 'text', text: 'Done' },
    ])
    expect(blocksOf('See:\n```python\nx = 1')).toEqual([{ kind: 'text', text: 'See:' }, { kind: 'code', text: 'x = 1' }])
    expect(blocksOf('')).toEqual([])
  })
})

it('every problem code from the phone has a clear message', () => {
  const java = readFileSync('android/app/src/main/java/app/pypath/personal/TutorPlugin.java', 'utf8')
  const codes = [...java.matchAll(/"([A-Z]+(?:_[A-Z]+)*)"\)?;/g)].map((m) => m[1]!).filter((c) => !['POST'].includes(c))
  expect(codes.length).toBeGreaterThan(8)
  for (const code of codes) expect(Object.keys(PROBLEMS)).toContain(code)
  expect(problemOf({ code: 'LIMIT' })).toBe('LIMIT')
  expect(problemOf(new Error('x'))).toBe('FAILED')
})

it('no key is written anywhere in the project', () => {
  const files = ['src', 'content', 'tests', 'docs', 'scripts', 'android/app/src'].flatMap((dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(tsx?|json|java|xml|md|py|mjs|css)$/.test(f.name) && !f.parentPath.includes('assets')).map((f) => `${f.parentPath}/${f.name}`),
  )
  expect(files.length).toBeGreaterThan(60)
  for (const file of files) expect(readFileSync(file, 'utf8'), file).not.toMatch(/nvapi-[\w-]{12,}/)
})
