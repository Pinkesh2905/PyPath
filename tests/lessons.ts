import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Lesson } from '../src/content/schema.ts'

export const contentDir = join(import.meta.dirname, '..', 'content')

/** Every lesson file, read fresh from disk. New files are picked up on their own. */
export const lessonFiles = readdirSync(contentDir, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.json') && file !== 'lesson.schema.json' && file !== 'projects.json')
  .map((file) => ({ file, data: JSON.parse(readFileSync(join(contentDir, file), 'utf8')) as Lesson }))
