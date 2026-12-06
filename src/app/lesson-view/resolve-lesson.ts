// Turns a lesson's meta and URL query into a ready lesson, or an error to show.
import { parseArithmeticQuery, resolveArithmeticLesson } from '../../features/arithmetic'
import {
  convertLessonSlugFor,
  parseConvertQuery,
  resolveConvertLesson,
} from '../../features/conversion'
import { type RoundingLesson, resolveRoundingLesson } from '../../features/rounding'
import type { Lesson } from '../../shared/lib/lesson'
import { type LessonMeta, placeholderLesson, shellLessonHref } from '../model'

export type CopyableResult = {
  spacedBinary: string
  hex: string
  decimal: string
}

export type StageNotice = {
  text: string
  linkLabel: string
  href: string
}

export type ResolvedLesson =
  | {
      ok: true
      lesson: Lesson
      bits?: string
      roundingLesson?: RoundingLesson
      notice: StageNotice | null
      watchOut: string[]
      copyResult: CopyableResult | null
    }
  | { ok: false; error: string }

const conversionNoticeCopy: Record<string, { text: string; linkLabel: string }> = {
  special: {
    text: 'This is a special value.',
    linkLabel: 'Open Special values →',
  },
  subnormal: {
    text: 'This number reaches the subnormal or overflow range.',
    linkLabel: 'Open Subnormals and limits →',
  },
  decimal: {
    text: 'This is a normal decimal number.',
    linkLabel: 'Open Decimal to binary32 →',
  },
}

const buildConversionNotice = (
  meta: LessonMeta,
  value: string,
  mode: string,
): StageNotice | null => {
  const targetSlug = convertLessonSlugFor(value, mode as Parameters<typeof convertLessonSlugFor>[1])
  if (targetSlug === meta.lesson) return null
  const copy = conversionNoticeCopy[targetSlug] ?? conversionNoticeCopy.decimal
  return {
    text: copy.text,
    linkLabel: copy.linkLabel,
    href: shellLessonHref('convert', targetSlug, 1, { value, mode }),
  }
}

/** Resolves URL parameters into a validated lesson bundle for LessonView. */
export const resolveLesson = (meta: LessonMeta, parameters: URLSearchParams): ResolvedLesson => {
  if (meta.kind === 'reference') {
    return {
      ok: true,
      lesson: placeholderLesson,
      bits: '01000001010001100000000000000000',
      notice: null,
      watchOut: [],
      copyResult: null,
    }
  }

  if (meta.kind === 'convert') {
    const resolved = resolveConvertLesson(parameters, meta.defaults)
    if (!resolved.ok) return resolved
    const { value, mode } = parseConvertQuery(parameters, meta.defaults)
    return {
      ok: true,
      lesson: resolved.lesson,
      bits: resolved.bits,
      notice: buildConversionNotice(meta, value, mode),
      watchOut: resolved.watchOut,
      copyResult: resolved.copyResult,
    }
  }

  if (meta.kind === 'rounding') {
    const focus = meta.lesson === 'ties' ? 'ties' : 'methods'
    const resolved = resolveRoundingLesson(parameters, meta.defaults, focus)
    if (!resolved.ok) return resolved
    return {
      ok: true,
      lesson: resolved.lesson,
      roundingLesson: resolved.lesson,
      notice: null,
      watchOut: resolved.watchOut,
      copyResult: null,
    }
  }

  const operation = meta.lesson === 'multiply' ? 'mul' : 'add'
  const resolved = resolveArithmeticLesson(parameters, meta.defaults, operation)
  if (!resolved.ok) return resolved
  return {
    ok: true,
    lesson: resolved.lesson,
    bits: resolved.bits,
    notice: null,
    watchOut: resolved.watchOut,
    copyResult: resolved.copyResult,
  }
}

export { parseArithmeticQuery, parseConvertQuery }
