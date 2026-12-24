import type { Lesson } from './schema'

export const PATHS: { id: Lesson['path']; name: string }[] = [
  { id: 'ai-basics', name: 'AI basics' },
  { id: 'llms', name: 'LLMs' },
  { id: 'rag', name: 'RAG' },
  { id: 'agents', name: 'Agents' },
  { id: 'python', name: 'Python' },
  { id: 'django', name: 'Django' },
]

export type Module = {
  /** Saved progress points at this. So never rename a module. */
  id: string
  path: Lesson['path']
  name: string
  lessons: Lesson[]
}

/** Lessons in learning order, grouped into modules. Each module ends with a checkpoint. */
export function toModules(lessons: Lesson[]): Module[] {
  const modules = new Map<string, Module>()
  for (const { id: path } of PATHS)
    for (const lesson of lessons.filter((l) => l.path === path).sort((a, b) => a.order - b.order)) {
      const id = `${path}/${lesson.module}`
      if (!modules.has(id)) modules.set(id, { id, path, name: lesson.module, lessons: [] })
      modules.get(id)!.lessons.push(lesson)
    }
  return [...modules.values()]
}
