// Builds the Test cases list from every example in the three features.
import type { DigitCountMode, NumberFormat, RoundingMode } from '../../entities/ieee754'
import { arithmeticExampleCases, type ArithmeticVariant } from '../../features/arithmetic'
import { convertExampleCases } from '../../features/conversion'
import { roundingExampleCases } from '../../features/rounding'

export type CaseGroup =
  | 'Convert (normal)'
  | 'Convert (special)'
  | 'Rounding'
  | 'Add (normal)'
  | 'Add (special)'
  | 'Add (range)'
  | 'Multiply (normal)'
  | 'Multiply (special)'
  | 'Multiply (range)'

export const caseGroups: readonly CaseGroup[] = [
  'Convert (normal)',
  'Convert (special)',
  'Rounding',
  'Add (normal)',
  'Add (special)',
  'Add (range)',
  'Multiply (normal)',
  'Multiply (special)',
  'Multiply (range)',
]

export type ConvertCase = {
  function: 'convert'
  group: 'Convert (normal)' | 'Convert (special)'
  value: string
  mode: RoundingMode
  expected: string
  note?: string
}

export type RoundingCase = {
  function: 'rounding'
  group: 'Rounding'
  value: string
  format: NumberFormat
  countMode: DigitCountMode
  digits: number
  expected: Record<RoundingMode, string>
  note?: string
}

export type ArithCase = {
  function: 'add' | 'mul'
  group: CaseGroup
  a: string
  b: string
  mode: RoundingMode
  expected: string
  variant: ArithmeticVariant
  note?: string
}

export type LessonCase = ConvertCase | RoundingCase | ArithCase

export const lessonCases: readonly LessonCase[] = [
  ...convertExampleCases.map(
    (entry): ConvertCase => ({
      function: 'convert',
      group: entry.group,
      value: entry.value,
      mode: entry.mode,
      expected: entry.expected,
      note: entry.note,
    }),
  ),
  ...roundingExampleCases.map(
    (entry): RoundingCase => ({
      function: 'rounding',
      group: 'Rounding',
      value: entry.value,
      format: entry.format,
      countMode: entry.countMode,
      digits: entry.digits,
      expected: entry.expected,
      note: entry.note,
    }),
  ),
  ...arithmeticExampleCases.map(
    (entry): ArithCase => ({
      function: entry.operation,
      group: entry.group,
      a: entry.first,
      b: entry.second,
      mode: entry.mode,
      expected: entry.expected,
      variant: entry.variant,
      note: entry.note,
    }),
  ),
]

export const arithCasesOf = (operation: 'add' | 'mul'): ArithCase[] =>
  lessonCases
    .filter((entry): entry is ArithCase => entry.function === 'add' || entry.function === 'mul')
    .filter((entry) => entry.function === operation)

export const convertCases = (): ConvertCase[] =>
  lessonCases.filter((entry): entry is ConvertCase => entry.function === 'convert')

export const roundingCases = (): RoundingCase[] =>
  lessonCases.filter((entry): entry is RoundingCase => entry.function === 'rounding')

export const caseLabelOf = (entry: LessonCase): string => {
  if (entry.function === 'convert') return `${entry.value} [${entry.mode}]`
  if (entry.function === 'rounding') {
    const count = entry.countMode === 'sig' ? 'significant digits' : 'digits after the point'
    return `${entry.value} (${entry.format}), ${entry.digits} ${count}`
  }
  const sign = entry.function === 'add' ? '+' : '×'
  return `${entry.a} ${sign} ${entry.b} [${entry.mode}]`
}

export const expectedLabelOf = (entry: LessonCase): string => {
  if (entry.function !== 'rounding') return entry.expected
  const { chop, up, down, nearest } = entry.expected
  return `chop ${chop}, up ${up}, down ${down}, nearest ${nearest}`
}
