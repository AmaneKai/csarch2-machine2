// Catalog of lessons and folders, plus the example presets shown in the UI.
import { convertLessonSlugFor } from '../../features/conversion'
import { type CaseGroup, caseGroups, caseLabelOf, lessonCases } from './lesson-cases'

export type FolderId = 'convert' | 'rounding' | 'arithmetic' | 'reference'
export type LessonKind = 'convert' | 'rounding' | 'arithmetic' | 'reference'
export type DifficultyLevel = 'Beginner' | 'Intermediate'

export type ExamplePreset = {
  label: string
  description: string
  folder: FolderId
  lesson: string
  params: Record<string, string>
}

export type LessonMeta = {
  id: string
  folder: FolderId
  lesson: string
  title: string
  shortTitle: string
  description: string
  level: DifficultyLevel
  kind: LessonKind
  defaults: Record<string, string>
  learn: readonly string[]
  examples: readonly ExamplePreset[]
}

export type FolderMeta = {
  id: FolderId
  number: string
  title: string
  tone: 'sign' | 'exp' | 'frac' | 'hex'
  lessons: readonly LessonMeta[]
}

export const folders: readonly FolderMeta[] = [
  {
    id: 'convert',
    number: '01',
    title: 'Convert',
    tone: 'exp',
    lessons: [
      {
        id: 'convert/decimal',
        folder: 'convert',
        lesson: 'decimal',
        title: 'Decimal to binary32',
        shortTitle: 'Decimal to binary32',
        description:
          'Turn a decimal number into its 32 IEEE 754 bits: sign, biased exponent, and fraction.',
        level: 'Beginner',
        kind: 'convert',
        defaults: { value: '12.375', mode: 'nearest' },
        learn: [
          'How the sign bit encodes positive and negative values',
          'How repeated division and multiplication convert to binary',
          'How normalization shifts the binary point and biases the exponent',
          'How the 23-bit fraction drops the hidden leading 1',
        ],
        examples: [
          {
            label: '12.375',
            description: 'Exact normal number',
            folder: 'convert',
            lesson: 'decimal',
            params: { value: '12.375', mode: 'nearest' },
          },
          {
            label: '0.1',
            description: 'Repeating binary fraction',
            folder: 'convert',
            lesson: 'decimal',
            params: { value: '0.1', mode: 'nearest' },
          },
          {
            label: '-5.5',
            description: 'Negative normal number',
            folder: 'convert',
            lesson: 'decimal',
            params: { value: '-5.5', mode: 'nearest' },
          },
          {
            label: '16777215.5',
            description: '24-bit boundary rounding',
            folder: 'convert',
            lesson: 'decimal',
            params: { value: '16777215.5', mode: 'nearest' },
          },
          {
            label: '10000000000',
            description: 'Large integer with collapsed zeros',
            folder: 'convert',
            lesson: 'decimal',
            params: { value: '10000000000', mode: 'nearest' },
          },
        ],
      },
      {
        id: 'convert/special',
        folder: 'convert',
        lesson: 'special',
        title: 'Special values (0, ∞, NaN)',
        shortTitle: 'Special values',
        description:
          'See how binary32 reserves exponent patterns for signed zero, infinity, and NaN.',
        level: 'Beginner',
        kind: 'convert',
        defaults: { value: 'NaN', mode: 'nearest' },
        learn: [
          'Why +0 and -0 share all-zero exponent and fraction bits',
          'How exponent 255 with zero fraction encodes ±Infinity',
          'How exponent 255 with non-zero fraction encodes NaN',
        ],
        examples: [
          {
            label: 'NaN',
            description: 'Not a Number',
            folder: 'convert',
            lesson: 'special',
            params: { value: 'NaN', mode: 'nearest' },
          },
          {
            label: '-Infinity',
            description: 'Negative infinity',
            folder: 'convert',
            lesson: 'special',
            params: { value: '-Infinity', mode: 'nearest' },
          },
          {
            label: '-0',
            description: 'Negative zero',
            folder: 'convert',
            lesson: 'special',
            params: { value: '-0', mode: 'nearest' },
          },
          {
            label: '0',
            description: 'Positive zero',
            folder: 'convert',
            lesson: 'special',
            params: { value: '0', mode: 'nearest' },
          },
        ],
      },
      {
        id: 'convert/subnormal',
        folder: 'convert',
        lesson: 'subnormal',
        title: 'Subnormals and limits',
        shortTitle: 'Subnormals and limits',
        description:
          'Explore gradual underflow below 2^-126 and overflow past the largest finite float.',
        level: 'Intermediate',
        kind: 'convert',
        defaults: { value: '1e-45', mode: 'nearest' },
        learn: [
          'Why exponent field 0 removes the hidden 1 for subnormals',
          'How subnormals count multiples of 2^-149 near zero',
          'How overflow chooses between Infinity and the largest finite float',
        ],
        examples: [
          {
            label: '1e-45',
            description: 'Smallest positive subnormal',
            folder: 'convert',
            lesson: 'subnormal',
            params: { value: '1e-45', mode: 'nearest' },
          },
          {
            label: '1e-40',
            description: 'Subnormal with rounding',
            folder: 'convert',
            lesson: 'subnormal',
            params: { value: '1e-40', mode: 'nearest' },
          },
          {
            label: '1e39',
            description: 'Overflow to Infinity',
            folder: 'convert',
            lesson: 'subnormal',
            params: { value: '1e39', mode: 'nearest' },
          },
          {
            label: '1e39 (chop)',
            description: 'Overflow capped to max float',
            folder: 'convert',
            lesson: 'subnormal',
            params: { value: '1e39', mode: 'chop' },
          },
        ],
      },
    ],
  },
  {
    id: 'rounding',
    number: '02',
    title: 'Rounding',
    tone: 'frac',
    lessons: [
      {
        id: 'rounding/methods',
        folder: 'rounding',
        lesson: 'methods',
        title: 'Four rounding methods',
        shortTitle: 'Four rounding methods',
        description: 'Compare chopping, round up, round down, and round to nearest side by side.',
        level: 'Beginner',
        kind: 'rounding',
        defaults: { value: '2.345', digits: '2' },
        learn: [
          'How chopping truncates toward zero',
          'How round-up and round-down depend on the sign',
          'How all four methods compare in one summary table',
        ],
        examples: [
          {
            label: '2.345 (2 digits)',
            description: 'Four methods compared',
            folder: 'rounding',
            lesson: 'methods',
            params: { value: '2.345', digits: '2' },
          },
          {
            label: '-2.345 (2 digits)',
            description: 'Negative sign flips up/down',
            folder: 'rounding',
            lesson: 'methods',
            params: { value: '-2.345', digits: '2' },
          },
          {
            label: '1.0111 binary (3 bits)',
            description: 'Binary tie, rounds up to even',
            folder: 'rounding',
            lesson: 'methods',
            params: { value: '1.0111', digits: '3', format: 'binary' },
          },
          {
            label: '12345 (2 significant)',
            description: 'Digits left of the point',
            folder: 'rounding',
            lesson: 'methods',
            params: { value: '12345', digits: '2', count: 'sig' },
          },
        ],
      },
      {
        id: 'rounding/ties',
        folder: 'rounding',
        lesson: 'ties',
        title: 'Ties to even',
        shortTitle: 'Ties to even',
        description: 'See how exact halfway ties pick the neighbor whose last kept digit is even.',
        level: 'Intermediate',
        kind: 'rounding',
        defaults: { value: '2.5', digits: '0' },
        learn: [
          'How to spot an exact halfway midpoint',
          'Why ties-to-even avoids long-run bias',
          'When an even last digit stays or increments',
        ],
        examples: [
          {
            label: '2.5 (0 digits)',
            description: 'Exact tie rounds to 2 (even)',
            folder: 'rounding',
            lesson: 'ties',
            params: { value: '2.5', digits: '0' },
          },
          {
            label: '3.5 (0 digits)',
            description: 'Exact tie rounds to 4 (even)',
            folder: 'rounding',
            lesson: 'ties',
            params: { value: '3.5', digits: '0' },
          },
          {
            label: '1.0101 binary (3 bits)',
            description: 'Binary tie that keeps the even bit',
            folder: 'rounding',
            lesson: 'ties',
            params: { value: '1.0101', digits: '3', format: 'binary' },
          },
        ],
      },
    ],
  },
  {
    id: 'arithmetic',
    number: '03',
    title: 'Arithmetic',
    tone: 'sign',
    lessons: [
      {
        id: 'arithmetic/add',
        folder: 'arithmetic',
        lesson: 'add',
        title: 'Add',
        shortTitle: 'Add',
        description:
          'Align exponents, add or subtract with the chosen method, normalize, and round.',
        level: 'Intermediate',
        kind: 'arithmetic',
        defaults: { a: '12.375', b: '0.1', mode: 'nearest' },
        learn: [
          'Why exponents must match before adding significands',
          'How no-guard-bits rounds the shifted operand to 24 bits',
          'How carries shift right and cancellation shifts left',
          'How the normalized result is encoded back to binary32',
        ],
        examples: [
          {
            label: '12.375 + 0.1',
            description: 'Align, round operand, and add',
            folder: 'arithmetic',
            lesson: 'add',
            params: { a: '12.375', b: '0.1', mode: 'nearest' },
          },
          {
            label: '1.5 + -1.25',
            description: 'Subtraction with cancellation',
            folder: 'arithmetic',
            lesson: 'add',
            params: { a: '1.5', b: '-1.25', mode: 'nearest' },
          },
          {
            label: '1 + -0.99999994',
            description: 'Operand rounding cancels to +0',
            folder: 'arithmetic',
            lesson: 'add',
            params: { a: '1', b: '-0.99999994', mode: 'nearest' },
          },
          {
            label: '1 + -0.99999994 (exact)',
            description: 'Exact method keeps 2^-24',
            folder: 'arithmetic',
            lesson: 'add',
            params: { a: '1', b: '-0.99999994', mode: 'nearest', method: 'exact' },
          },
          {
            label: '10000000000 + 1',
            description: 'Large shift drops small operand',
            folder: 'arithmetic',
            lesson: 'add',
            params: { a: '10000000000', b: '1', mode: 'nearest' },
          },
        ],
      },
      {
        id: 'arithmetic/multiply',
        folder: 'arithmetic',
        lesson: 'multiply',
        title: 'Multiply',
        shortTitle: 'Multiply',
        description:
          'XOR signs, add exponents, multiply 24-bit significands, normalize, and round.',
        level: 'Intermediate',
        kind: 'arithmetic',
        defaults: { a: '12.375', b: '2', mode: 'nearest' },
        learn: [
          'How sign bits XOR and exponents add directly',
          'How 24-bit × 24-bit partial products form a 48-bit result',
          'How the 48-bit product normalizes and rounds to 24 bits',
        ],
        examples: [
          {
            label: '12.375 × 2',
            description: 'Exact power-of-two scale',
            folder: 'arithmetic',
            lesson: 'multiply',
            params: { a: '12.375', b: '2', mode: 'nearest' },
          },
          {
            label: '0.1 × 0.1',
            description: '48-bit product with rounding',
            folder: 'arithmetic',
            lesson: 'multiply',
            params: { a: '0.1', b: '0.1', mode: 'nearest' },
          },
          {
            label: '1e20 × 1e20',
            description: 'Product overflows to Infinity',
            folder: 'arithmetic',
            lesson: 'multiply',
            params: { a: '1e20', b: '1e20', mode: 'nearest' },
          },
        ],
      },
    ],
  },
  {
    id: 'reference',
    number: '04',
    title: 'Reference',
    tone: 'hex',
    lessons: [
      {
        id: 'reference/player',
        folder: 'reference',
        lesson: 'player',
        title: 'How the player works',
        shortTitle: 'How the player works',
        description: 'A quick reference showing the 32-bit register, step timeline, and work tape.',
        level: 'Beginner',
        kind: 'reference',
        defaults: {},
        learn: [
          'How each step explains one idea at a time',
          'How the 32-bit isometric register builds bit by bit',
          'How keyboard shortcuts navigate steps and playback',
        ],
        examples: [],
      },
    ],
  },
]

export const allLessons: readonly LessonMeta[] = folders.flatMap((folder) => folder.lessons)

export const defaultLesson = allLessons[0]

export const lessonByPath = (folderId: string, lessonSlug: string): LessonMeta | null =>
  allLessons.find((entry) => entry.folder === folderId && entry.lesson === lessonSlug) ?? null

export const folderOf = (folderId: FolderId): FolderMeta => {
  const found = folders.find((entry) => entry.id === folderId)
  if (!found) throw new Error(`Unknown folder: ${folderId}`)
  return found
}

export const lessonPositionInFolder = (meta: LessonMeta): { index: number; total: number } => {
  const folder = folderOf(meta.folder)
  const index = folder.lessons.findIndex((entry) => entry.id === meta.id)
  return { index: index + 1, total: folder.lessons.length }
}

export const shellLessonHref = (
  folder: FolderId | string,
  lesson: string,
  step = 1,
  params: Record<string, string | number | undefined> = {},
): string => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value))
  }
  const query = search.toString()
  return `#/${folder}/${lesson}/${step}${query ? `?${query}` : ''}`
}

export const shellHrefForCase = (entry: (typeof lessonCases)[number]): string => {
  if (entry.function === 'convert') {
    const slug = convertLessonSlugFor(entry.value, entry.mode)
    return shellLessonHref('convert', slug, 1, { value: entry.value, mode: entry.mode })
  }
  if (entry.function === 'rounding') {
    const slug = entry.note?.toLowerCase().includes('tie') ? 'ties' : 'methods'
    return shellLessonHref('rounding', slug, 1, {
      value: entry.value,
      digits: String(entry.digits),
      format: entry.format,
      count: entry.countMode,
    })
  }
  const slug = entry.function === 'mul' ? 'multiply' : 'add'
  return shellLessonHref('arithmetic', slug, 1, {
    a: entry.a,
    b: entry.b,
    mode: entry.mode,
  })
}

export type SearchResult = {
  title: string
  subtitle: string
  href: string
  badge: string
}

export const searchCatalog = (query: string): SearchResult[] => {
  const normalized = query.trim().toLowerCase()
  const lessonHits: SearchResult[] = allLessons
    .filter(
      (entry) =>
        normalized === '' ||
        entry.title.toLowerCase().includes(normalized) ||
        entry.description.toLowerCase().includes(normalized) ||
        entry.folder.includes(normalized),
    )
    .map((entry) => ({
      title: entry.title,
      subtitle: `${folderOf(entry.folder).number}. ${folderOf(entry.folder).title}`,
      href: shellLessonHref(entry.folder, entry.lesson, 1, entry.defaults),
      badge: 'Lesson',
    }))

  if (normalized === '') return lessonHits

  const caseHits: SearchResult[] = lessonCases
    .filter((entry) => {
      const text = `${caseLabelOf(entry)} ${entry.note ?? ''} ${entry.group}`.toLowerCase()
      return text.includes(normalized)
    })
    .slice(0, 8)
    .map((entry) => ({
      title: caseLabelOf(entry),
      subtitle: entry.note ?? entry.group,
      href: shellHrefForCase(entry),
      badge: 'Case',
    }))

  return [...lessonHits, ...caseHits].slice(0, 12)
}

export const groupedCases = (): { group: CaseGroup; entries: typeof lessonCases }[] =>
  caseGroups.map((group) => ({
    group,
    entries: lessonCases.filter((entry) => entry.group === group),
  }))
