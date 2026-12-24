import { toModules } from './paths'
import type { Lesson } from './schema'

// Every lesson file is found on its own. The tests check them against the strict schema.
const files = import.meta.glob<Lesson>('/content/*/*.json', { eager: true, import: 'default' })

export const modules = toModules(Object.values(files))
