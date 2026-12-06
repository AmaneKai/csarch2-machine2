import { describe, expect, it } from 'vitest'
import { convertLessonSlugFor } from '../../features/conversion'
import { parseWithSchema, roundingModeSchema } from '../../shared/lib/validation'
import { resolveLesson } from '../lesson-view/resolve-lesson'
import { allLessons, type LessonMeta, shellLessonHref } from '../model'

const checkInputs = (meta: LessonMeta, parameters: Record<string, string>): void => {
  const search = new URLSearchParams(parameters)
  if (parameters.mode !== undefined) {
    expect(parseWithSchema(roundingModeSchema, parameters.mode).ok).toBe(true)
  }
  const resolved = resolveLesson(meta, search)
  expect(resolved.ok).toBe(true)
  if (resolved.ok) {
    expect(resolved.lesson.steps.length).toBeGreaterThan(0)
  }
}

describe('Test 1 - every catalog lesson default and example builds a valid lesson [Positive]', () => {
  describe.each(allLessons)('Given: $id', (meta) => {
    describe('When: the default parameters are resolved', () => {
      it('Then: a valid lesson is produced', () => {
        checkInputs(meta, meta.defaults)
      })
    })

    if (meta.examples.length > 0) {
      describe.each(meta.examples)('When: example "$label" is resolved', (example) => {
        it('Then: a valid lesson is produced', () => {
          checkInputs(meta, example.params)
        })
      })
    }
  })
})

describe('Test 2 - convertLessonSlugFor classifies convert inputs [Positive]', () => {
  describe('Given: representative conversion inputs', () => {
    describe('When: convertLessonSlugFor classifies each value', () => {
      it.each([
        ['12.375', 'decimal'],
        ['0.1', 'decimal'],
        ['NaN', 'special'],
        ['Infinity', 'special'],
        ['-Infinity', 'special'],
        ['0', 'special'],
        ['-0', 'special'],
        ['1e-45', 'subnormal'],
        ['1e39', 'subnormal'],
      ] as const)('Then: %s maps to %s', (value, expected) => {
        expect(convertLessonSlugFor(value, 'nearest')).toBe(expected)
      })
    })
  })
})

describe('Test 3 - a cleared operand is reported, not refilled [Negative]', () => {
  const lessonIds = ['arithmetic/add', 'arithmetic/multiply']
  describe.each(lessonIds)('Given: the %s lesson', (lessonId) => {
    const meta = allLessons.find((lesson) => lesson.id === lessonId)
    describe('When: the first operand is submitted empty', () => {
      it('Then: the href keeps the empty value and the lesson says the input is empty', () => {
        if (meta === undefined) throw new Error(`missing lesson ${lessonId}`)
        const href = shellLessonHref(meta.folder, meta.lesson, 1, { a: '', b: '0.1' })
        const search = new URLSearchParams(href.split('?')[1])
        expect(search.get('a')).toBe('')
        const resolved = resolveLesson(meta, search)
        expect(resolved.ok).toBe(false)
        if (!resolved.ok) expect(resolved.error).toContain('empty')
      })
    })
  })
})

describe('Test 4 - the align caption counts digits correctly [Positive]', () => {
  const shifts: [string, string, string][] = [
    ['1.5', '0.75', '1 digit sticks out past 24.'],
    ['1', '0.25', '2 digits stick out past 24.'],
  ]
  describe.each(shifts)('Given: %s + %s', (first, second, caption) => {
    describe('When: the Add lesson is built', () => {
      it(`Then: the caption reads "${caption}"`, () => {
        const meta = allLessons.find((lesson) => lesson.id === 'arithmetic/add')
        if (meta === undefined) throw new Error('missing add lesson')
        const resolved = resolveLesson(meta, new URLSearchParams({ a: first, b: second }))
        expect(resolved.ok).toBe(true)
        if (resolved.ok) expect(JSON.stringify(resolved.lesson)).toContain(caption)
      })
    })
  })
})
