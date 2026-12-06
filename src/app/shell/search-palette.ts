// Builds the sections of search results from lessons, examples and recent entries.
import {
  allLessons,
  folderDoneCount,
  folderOf,
  folders,
  lessonByPath,
  type ProgressMap,
  type RecentEntry,
  searchCatalog,
  shellLessonHref,
} from '../model'

export type PaletteItem = {
  id: string
  title: string
  subtitle: string
  href: string
  tone: 'sign' | 'exp' | 'frac' | 'hex'
  rightText: string
}

export type PaletteSection = {
  heading: string
  rightMeta: string
  items: PaletteItem[]
}

const buildRecentItems = (recent: RecentEntry[]): PaletteItem[] =>
  recent
    .map((entry) => {
      const [folderId, slug] = entry.lessonId.split('/')
      const meta = lessonByPath(folderId, slug)
      if (!meta) return null
      const folder = folderOf(meta.folder)
      return {
        id: `recent-${meta.id}`,
        title: `${meta.shortTitle} · ${folder.number} ${folder.title}`,
        subtitle: `Continue at step ${entry.step}`,
        href: entry.href,
        tone: folder.tone,
        rightText: `step ${entry.step}`,
      }
    })
    .filter((item): item is PaletteItem => item !== null)

export const buildSearchSections = (
  query: string,
  recent: RecentEntry[],
  progress: ProgressMap,
): PaletteSection[] => {
  const normalized = query.trim().toLowerCase()

  if (normalized !== '') {
    const hits = searchCatalog(query).map((hit, index) => ({
      id: `hit-${index}-${hit.href}`,
      title: hit.title,
      subtitle: hit.subtitle,
      href: hit.href,
      tone: 'exp' as const,
      rightText: hit.badge,
    }))
    return [{ heading: 'RESULTS', rightMeta: `${hits.length} found`, items: hits }]
  }

  const sections: PaletteSection[] = []
  const recentItems = buildRecentItems(recent)
  if (recentItems.length > 0) {
    sections.push({
      heading: 'RECENT',
      rightMeta: String(recentItems.length),
      items: recentItems,
    })
  }

  for (const folder of folders) {
    sections.push({
      heading: `${folder.number} · ${folder.title.toUpperCase()}`,
      rightMeta: `${folderDoneCount(progress, folder)}/${folder.lessons.length} done`,
      items: folder.lessons.map((lesson) => ({
        id: `lesson-${lesson.id}`,
        title: lesson.title,
        subtitle: lesson.description,
        href: shellLessonHref(lesson.folder, lesson.lesson, 1, lesson.defaults),
        tone: folder.tone,
        rightText: `${lesson.examples.length > 0 ? `${lesson.examples.length} examples` : 'reference'}`,
      })),
    })
  }

  return sections
}

export { allLessons, folders }
