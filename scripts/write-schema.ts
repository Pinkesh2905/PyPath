// Writes content/lesson.schema.json, so VS Code can check lesson files while you type.
import { writeFileSync } from 'node:fs'
import { z } from 'zod'
import { lessonSchema } from '../src/content/schema.ts'

const json = JSON.stringify(z.toJSONSchema(lessonSchema, { io: 'input' }), null, 2) + '\n'
writeFileSync(new URL('../content/lesson.schema.json', import.meta.url), json)
console.log('content/lesson.schema.json updated')
