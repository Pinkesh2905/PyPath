import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { backupSchema } from './backup'
import { loadBackup, readAll } from './db'
import { dayKey } from './game'

/** Makes a backup file. On the phone, Android asks where to put it. Returns false if the learner closed that window. */
export async function saveBackup() {
  const name = `pypath-${dayKey()}.json`
  const data = JSON.stringify(await readAll())
  if (!Capacitor.isNativePlatform()) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    link.download = name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    return true
  }
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
  try {
    await Share.share({ title: 'PyPath progress', files: [uri], dialogTitle: 'Save your progress' })
    return true
  } catch (error) {
    if (/cancel/i.test(String(error))) return false
    throw error
  }
}

/** Adds a backup file to the progress on this phone. Returns false if it is not a PyPath file. */
export async function openBackup(file: File) {
  let raw: unknown
  try {
    raw = JSON.parse(await file.text())
  } catch {
    return false
  }
  const result = backupSchema.safeParse(raw)
  if (!result.success) return false
  await loadBackup(result.data)
  return true
}
