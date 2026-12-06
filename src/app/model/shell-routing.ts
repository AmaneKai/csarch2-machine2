import { parseArithmeticQuery } from '../../features/arithmetic'
import { convertLessonSlugFor, parseConvertQuery } from '../../features/conversion'
import { parseRoundingQuery } from '../../features/rounding'
import { parseWithSchema, stepParamSchema } from '../../shared/lib/validation'
import { defaultLesson, lessonByPath, type LessonMeta, shellLessonHref } from './catalog'

export type ShellRoute =
  | { kind: 'redirect'; to: string }
  | {
      kind: 'lesson'
      meta: LessonMeta
      step: number
      params: URLSearchParams
    }
  | { kind: 'cases' }
  | { kind: 'playground' }
  | { kind: 'notfound'; hash: string }

const defaultLessonHref = (): string =>
  shellLessonHref(defaultLesson.folder, defaultLesson.lesson, 1, defaultLesson.defaults)

const redirectConvert = (parameters: URLSearchParams): string => {
  const { value, mode } = parseConvertQuery(parameters)
  const slug = value.trim() === '' ? 'decimal' : convertLessonSlugFor(value, mode)
  return shellLessonHref('convert', slug, 1, { value: value || '12.375', mode })
}

const redirectRounding = (parameters: URLSearchParams): string => {
  const { value, digits } = parseRoundingQuery(parameters)
  return shellLessonHref('rounding', 'methods', 1, { value, digits })
}

const redirectArithmetic = (parameters: URLSearchParams): string => {
  const { a, b, mode } = parseArithmeticQuery(parameters)
  const slug = parameters.get('op') === 'mul' ? 'multiply' : 'add'
  return shellLessonHref('arithmetic', slug, 1, { a, b, mode })
}

const legacyRedirectTable: Record<string, (parameters: URLSearchParams) => string> = {
  '': defaultLessonHref,
  '/': defaultLessonHref,
  '/learn': defaultLessonHref,
  '/plain': defaultLessonHref,
  '/convert': redirectConvert,
  '/lessons/convert': redirectConvert,
  '/rounding': redirectRounding,
  '/lessons/rounding': redirectRounding,
  '/arithmetic': redirectArithmetic,
  '/lessons/arith': redirectArithmetic,
  '/lessons': () => shellLessonHref('reference', 'player', 1),
}

export const parseShellRoute = (hash: string): ShellRoute => {
  const [path, query = ''] = hash.replace(/^#/, '').split('?', 2)
  const parameters = new URLSearchParams(query)

  if (path === '/qa') return { kind: 'playground' }
  if (path === '/cases') return { kind: 'cases' }

  const redirect = legacyRedirectTable[path]
  if (redirect) return { kind: 'redirect', to: redirect(parameters) }

  const segments = path.replace(/^\/+/, '').split('/').filter(Boolean)
  if (segments.length < 2 || segments.length > 3) return { kind: 'notfound', hash }

  const [folderId, lessonSlug, stepText] = segments
  const meta = lessonByPath(folderId, lessonSlug)
  const stepResult = parseWithSchema(stepParamSchema, stepText)
  if (!meta || !stepResult.ok) return { kind: 'notfound', hash }

  return { kind: 'lesson', meta, step: stepResult.value, params: parameters }
}
