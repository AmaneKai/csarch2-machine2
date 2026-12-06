import { describe, expect, it } from 'vitest'
import { specialCopy } from '../../entities/lesson'
import {
  addCopy,
  multiplyCopy,
  prepareArithLesson,
  specialRuleCopy,
} from '../../features/arithmetic'
import { convertCopy, prepareConvertPageLesson } from '../../features/conversion'
import { prepareRoundingLesson, roundingCopy } from '../../features/rounding'
import { allowedStepNames, type Lesson, maximumTimelineNameLength } from '../../shared/lib/lesson'
import { countSentenceWords, splitSentences } from '../../shared/lib/text'
import { lessonCases, placeholderLesson } from '../model'

type Built = { label: string; lesson: Lesson; storesBits: boolean }

const unwrap = (label: string, prepared: { kind: string; lesson?: Lesson }): Lesson => {
  if (prepared.kind !== 'lesson' || !prepared.lesson) throw new Error(`No lesson for ${label}`)
  return prepared.lesson
}

const buildAllLessons = (): Built[] => {
  const built: Built[] = [{ label: 'placeholder', lesson: placeholderLesson, storesBits: true }]
  for (const entry of lessonCases) {
    if (entry.function === 'convert') {
      const prepared = prepareConvertPageLesson(entry.value, entry.mode)
      built.push({
        label: `convert ${entry.value}`,
        lesson: unwrap(entry.value, prepared),
        storesBits: true,
      })
    } else if (entry.function === 'rounding') {
      const prepared = prepareRoundingLesson(entry.value, entry.digits, 'methods', entry)
      built.push({
        label: `rounding ${entry.value}`,
        lesson: unwrap(entry.value, prepared),
        storesBits: false,
      })
    } else {
      const prepared = prepareArithLesson(entry.a, entry.b, entry.function, entry.mode)
      built.push({
        label: `${entry.function} ${entry.a} ${entry.b} ${entry.mode}`,
        lesson: unwrap(entry.a, prepared),
        storesBits: true,
      })
    }
  }
  return built
}

const lessons = buildAllLessons()

describe('Test 1 - every lesson uses the same step names [Positive]', () => {
  describe('Given: every lesson built from the shared cases', () => {
    describe('When: the step names are read', () => {
      it('Then: every name is in the shared list and fits the timeline', () => {
        for (const { label, lesson } of lessons) {
          for (const step of lesson.steps) {
            expect(allowedStepNames, `${label}: ${step.name}`).toContain(step.name)
            expect(step.name.length, `${label}: ${step.name}`).toBeLessThanOrEqual(
              maximumTimelineNameLength,
            )
          }
        }
      })
      it('Then: lessons that store bits end with Store exp, Store frac and Result', () => {
        for (const { label, lesson, storesBits } of lessons) {
          if (!storesBits) continue
          const names = lesson.steps.map((step) => step.name)
          expect(names.at(-1), label).toBe('Result')
          const storing = names.filter((name) => name === 'Store exp' || name === 'Store frac')
          if (storing.length > 0) {
            const tail = names.slice(-3)
            expect(new Set(tail), label).toEqual(new Set(['Store exp', 'Store frac', 'Result']))
          }
          expect(names, label).not.toContain('Exponent')
          expect(names, label).not.toContain('Fraction')
        }
      })
    })
  })
})

describe('Test 2 - the exponent chip says what it shows [Positive]', () => {
  describe('Given: every lesson that has an exponent chip', () => {
    describe('When: the chip labels are read move by move', () => {
      it('Then: the label is true exp first and stored exp after, never back', () => {
        for (const { label, lesson, storesBits } of lessons) {
          if (!storesBits) continue
          const moves = lesson.steps.flatMap((step) => step.moves)
          const labels = moves.map((move) => move.chipLabels?.find((text) => /exp$/.test(text)))
          expect(
            labels.every((text) => text === 'true exp' || text === 'stored exp'),
            label,
          ).toBe(true)
          const firstStored = labels.indexOf('stored exp')
          expect(firstStored, label).toBeGreaterThanOrEqual(0)
          expect(
            labels.slice(firstStored).every((text) => text === 'stored exp'),
            label,
          ).toBe(true)
        }
      })
      it('Then: the bias is added at the first place-value test, not before', () => {
        const entry = lessons.find((built) => built.label === 'convert 12.375')
        const storeExp = entry?.lesson.steps.find((step) => step.name === 'Store exp')
        expect(storeExp?.moves[0].chipLabels?.[1]).toBe('true exp')
        expect(storeExp?.moves[1].chipLabels?.[1]).toBe('stored exp')
        const multiply = lessons.find((built) => built.label.startsWith('mul 12.375 2'))
        const exponents = multiply?.lesson.steps.find((step) => step.name === 'Exponents')
        expect(exponents?.moves[0].chipLabels?.[2]).toBe('stored exp')
        const operands = multiply?.lesson.steps.find((step) => step.name === 'Operands')
        expect(operands?.moves[0].chipLabels?.[2]).toBe('true exp')
      })
    })
  })
})

const templatesOf = (value: unknown): string[] => {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(templatesOf)
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(templatesOf)
  return []
}

const sentencesOf = (lesson: Lesson): string[] =>
  lesson.steps.flatMap((step) => [
    ...splitSentences(step.title),
    ...step.paragraphs.flatMap(splitSentences),
    ...splitSentences(step.why),
    ...step.moves.flatMap((move) => splitSentences(move.caption)),
  ])

describe('Test 3 - every lesson keeps to the 20-word rule [Positive]', () => {
  describe('Given: all copy templates and every generated lesson', () => {
    describe('When: every sentence is counted', () => {
      it('Then: none has more than 20 words', () => {
        const templates = [
          convertCopy,
          specialCopy,
          addCopy,
          multiplyCopy,
          roundingCopy,
          specialRuleCopy,
        ].flatMap(templatesOf)
        const sentences = [
          ...templates.flatMap(splitSentences),
          ...lessons.flatMap(({ lesson }) => sentencesOf(lesson)),
        ]
        const tooLong = sentences.filter((sentence) => countSentenceWords(sentence) > 20)
        expect([...new Set(tooLong)]).toEqual([])
        expect(sentences.length).toBeGreaterThan(1000)
      })
    })
  })
})
