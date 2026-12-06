// The example cases for Rounding, shown on the Test cases page.
import type { DigitCountMode, NumberFormat, RoundingMode } from '../../../entities/ieee754'

export type RoundingExampleCase = {
  value: string
  format: NumberFormat
  countMode: DigitCountMode
  digits: number
  expected: Record<RoundingMode, string>
  note?: string
}

const example = (
  value: string,
  format: NumberFormat,
  digits: number,
  [chop, up, down, nearest]: [string, string, string, string],
  note?: string,
  countMode: DigitCountMode = 'frac',
): RoundingExampleCase => ({
  value,
  format,
  countMode,
  digits,
  expected: { chop, up, down, nearest },
  note,
})

export const roundingExampleCases: readonly RoundingExampleCase[] = [
  example('1.0101', 'binary', 3, ['1.010', '1.011', '1.010', '1.010'], 'a tie, goes to even'),
  example('1.0111', 'binary', 3, ['1.011', '1.100', '1.011', '1.100'], 'a tie, goes to even'),
  example('-1.0111', 'binary', 3, ['-1.011', '-1.011', '-1.100', '-1.100'], 'negative tie'),
  example('1.0110101', 'binary', 4, ['1.0110', '1.0111', '1.0110', '1.0111']),
  example('1.1111', 'binary', 3, ['1.111', '10.000', '1.111', '10.000'], 'rounding carries'),
  example('1.1', 'binary', 5, ['1.10000', '1.10000', '1.10000', '1.10000'], 'exact'),
  example('2.345', 'decimal', 2, ['2.34', '2.35', '2.34', '2.34']),
  example('2.355', 'decimal', 2, ['2.35', '2.36', '2.35', '2.36'], 'a tie, goes to even'),
  example('-7.8', 'decimal', 0, ['-7', '-7', '-8', '-8'], 'negative'),
  example('12345', 'decimal', 2, ['12000', '13000', '12000', '12000'], 'significant digits', 'sig'),
  example(
    '0.0012345',
    'decimal',
    2,
    ['0.0012', '0.0013', '0.0012', '0.0012'],
    'significant digits',
    'sig',
  ),
  example('0', 'decimal', 3, ['0.000', '0.000', '0.000', '0.000'], 'zero'),
]
