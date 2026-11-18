import { describe, expect, it } from 'vitest'
import { convertLessonSlugFor } from '../../features/conversion'
import { parseWithSchema, roundingModeSchema } from '../../shared/lib/validation'
import { resolveLesson } from '../lesson-view/resolve-lesson'
import { allLessons, type LessonMeta } from '../model'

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
