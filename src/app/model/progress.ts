// Saves completed lessons and recent entries in localStorage, validated with Zod.
import { z } from 'zod'
import { allLessons, type FolderMeta } from './catalog'

const storageKey = 'machine2.progress.v1'
const recentKey = 'machine2.recent.v1'
const versionKey = 'machine2.progress.version'
const currentVersion = 'v2'

const recentEntrySchema = z.object({
  lessonId: z.string(),
  step: z.number(),
  href: z.string(),
})

const recentListSchema = z.array(recentEntrySchema)
const progressMapSchema = z.record(z.string(), z.unknown())

export type RecentEntry = z.infer<typeof recentEntrySchema>
export type ProgressMap = Record<string, true>

const ensureInitialized = (): void => {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (window.localStorage.getItem(versionKey) === currentVersion) return
    window.localStorage.removeItem(storageKey)
    window.localStorage.removeItem(recentKey)
    window.localStorage.setItem(versionKey, currentVersion)
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

const readStorage = (key: string): unknown => {
  if (typeof window === 'undefined' || !window.localStorage) return null
  ensureInitialized()
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return null
  }
}

const writeStorage = (key: string, value: unknown): void => {
  if (typeof window === 'undefined' || !window.localStorage) return
  ensureInitialized()
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export const loadRecent = (): RecentEntry[] => {
  const raw = readStorage(recentKey)
  if (!Array.isArray(raw)) return []
  return raw
    .map((entry) => recentEntrySchema.safeParse(entry))
    .filter((parsed) => parsed.success)
    .map((parsed) => parsed.data)
}

export const recordRecent = (entry: RecentEntry): RecentEntry[] => {
  const existing = loadRecent().filter((item) => item.lessonId !== entry.lessonId)
  const next = recentListSchema.parse([entry, ...existing].slice(0, 4))
  writeStorage(recentKey, next)
  return next
}

// Reads saved progress; resets it if the stored version or shape is wrong.
export const loadProgress = (): ProgressMap => {
  const parsed = progressMapSchema.safeParse(readStorage(storageKey))
  if (!parsed.success) return {}
  const clean: ProgressMap = {}
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === true) clean[key] = true
  }
  return clean
}

export const saveProgress = (progress: ProgressMap): void => {
  writeStorage(storageKey, progress)
}

// Returns new progress with the lesson marked done and saves it.
export const markLessonDone = (progress: ProgressMap, lessonId: string): ProgressMap => {
  if (progress[lessonId]) return progress
  const next: ProgressMap = { ...progress, [lessonId]: true }
  saveProgress(next)
  return next
}

export const isLessonDone = (progress: ProgressMap, lessonId: string): boolean =>
  progress[lessonId] === true

export const folderDoneCount = (progress: ProgressMap, folder: FolderMeta): number =>
  folder.lessons.filter((lesson) => isLessonDone(progress, lesson.id)).length

export const totalDoneCount = (progress: ProgressMap): number =>
  allLessons.filter((lesson) => isLessonDone(progress, lesson.id)).length
