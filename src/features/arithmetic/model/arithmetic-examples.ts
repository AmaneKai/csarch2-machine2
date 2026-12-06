// The example cases for Arithmetic: normal, special and edge inputs, shown on the Test cases page.
import type { ArithmeticOperation, RoundingMode } from '../../../entities/ieee754'

export type ArithmeticCaseGroup =
  | 'Add (normal)'
  | 'Add (special)'
  | 'Add (range)'
  | 'Multiply (normal)'
  | 'Multiply (special)'
  | 'Multiply (range)'

export type ArithmeticVariant = 'special-rule' | 'add' | 'multiply'

export type ArithmeticExampleCase = {
  operation: ArithmeticOperation
  group: ArithmeticCaseGroup
  first: string
  second: string
  mode: RoundingMode
  expected: string
  variant: ArithmeticVariant
  note?: string
}

const makeArithmeticCase = (
  operation: ArithmeticOperation,
  group: ArithmeticCaseGroup,
  first: string,
  second: string,
  expected: string,
  variant: ArithmeticVariant,
  mode: RoundingMode = 'nearest',
  note?: string,
): ArithmeticExampleCase => ({
  operation,
  group,
  first,
  second,
  mode,
  expected,
  variant,
  note,
})

export const arithmeticExampleCases: readonly ArithmeticExampleCase[] = [
  makeArithmeticCase(
    'add',
    'Add (normal)',
    '12.375',
    '0.1',
    '0x4147999A',
    'add',
    'nearest',
    'has a Round step',
  ),
  makeArithmeticCase(
    'add',
    'Add (normal)',
    '1.5',
    '1.5',
    '0x40400000',
    'add',
    'nearest',
    'shift right 1',
  ),
  makeArithmeticCase(
    'add',
    'Add (normal)',
    '1.5',
    '-1.25',
    '0x3E800000',
    'add',
    'nearest',
    'shift left 2',
  ),
  makeArithmeticCase('add', 'Add (normal)', '1.5', '2.25', '0x40700000', 'add', 'nearest', 'exact'),
  makeArithmeticCase(
    'add',
    'Add (normal)',
    '10000000000',
    '1',
    '0x501502F9',
    'add',
    'nearest',
    'shift 33',
  ),
  makeArithmeticCase(
    'add',
    'Add (normal)',
    '16777215',
    '0.75',
    '0x4B800000',
    'add',
    'nearest',
    'round carries into a new digit',
  ),
  makeArithmeticCase(
    'add',
    'Add (normal)',
    '1.0000001',
    '-1',
    '0x34000000',
    'add',
    'nearest',
    'cancels 23 digits, shift left',
  ),
  makeArithmeticCase('add', 'Add (special)', '0', '5', '0x40A00000', 'special-rule'),
  makeArithmeticCase('add', 'Add (special)', 'Infinity', '1', '0x7F800000', 'special-rule'),
  makeArithmeticCase('add', 'Add (special)', 'Infinity', '-Infinity', '0x7FC00000', 'special-rule'),
  makeArithmeticCase('add', 'Add (special)', 'NaN', '1', '0x7FC00000', 'special-rule'),
  makeArithmeticCase('add', 'Add (special)', '0', '-0', '0x00000000', 'special-rule'),
  makeArithmeticCase('add', 'Add (special)', '-0', '-0', '0x80000000', 'special-rule'),
  makeArithmeticCase(
    'add',
    'Add (range)',
    '1.5',
    '-1.5',
    '0x00000000',
    'add',
    'nearest',
    'exactly zero',
  ),
  makeArithmeticCase(
    'add',
    'Add (range)',
    '1.5',
    '-1.5',
    '0x80000000',
    'add',
    'down',
    'exactly zero, round down',
  ),
  makeArithmeticCase(
    'add',
    'Add (range)',
    '1e-45',
    '1e-45',
    '0x00000002',
    'add',
    'nearest',
    'subnormal operands',
  ),
  makeArithmeticCase(
    'add',
    'Add (range)',
    '0x00800000',
    '0x807FFFFF',
    '0x00000001',
    'add',
    'nearest',
    'subnormal result',
  ),
  makeArithmeticCase(
    'add',
    'Add (range)',
    '3.4028235e38',
    '3.4028235e38',
    '0x7F800000',
    'add',
    'nearest',
    'too big',
  ),
  makeArithmeticCase(
    'add',
    'Add (range)',
    '3.4028235e38',
    '3.4028235e38',
    '0x7F7FFFFF',
    'add',
    'chop',
    'too big, chopped',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (normal)',
    '12.375',
    '2',
    '0x41C60000',
    'multiply',
    'nearest',
    '130 + 128 − 127 = 131',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (normal)',
    '1.5',
    '1.5',
    '0x40100000',
    'multiply',
    'nearest',
    'shift right 1',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (normal)',
    '0.1',
    '0.1',
    '0x3C23D70B',
    'multiply',
    'nearest',
    'has a Round step',
  ),
  makeArithmeticCase('mul', 'Multiply (normal)', '-3', '4', '0xC1400000', 'multiply'),
  makeArithmeticCase(
    'mul',
    'Multiply (normal)',
    '0x3FFFFFFE',
    '0x3F800001',
    '0x40000000',
    'multiply',
    'nearest',
    'round carries into a new digit',
  ),
  makeArithmeticCase('mul', 'Multiply (special)', 'Infinity', '0', '0x7FC00000', 'special-rule'),
  makeArithmeticCase('mul', 'Multiply (special)', 'Infinity', '-2', '0xFF800000', 'special-rule'),
  makeArithmeticCase('mul', 'Multiply (special)', '0', '-5', '0x80000000', 'special-rule'),
  makeArithmeticCase('mul', 'Multiply (special)', 'NaN', '1', '0x7FC00000', 'special-rule'),
  makeArithmeticCase(
    'mul',
    'Multiply (range)',
    '1e20',
    '1e20',
    '0x7F800000',
    'multiply',
    'nearest',
    'too big',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (range)',
    '1e20',
    '1e20',
    '0x7F7FFFFF',
    'multiply',
    'chop',
    'too big, chopped',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (range)',
    '1e-30',
    '1e-30',
    '0x00000000',
    'multiply',
    'nearest',
    'underflow',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (range)',
    '1e-30',
    '1e-30',
    '0x00000001',
    'multiply',
    'up',
    'underflow, rounded up',
  ),
  makeArithmeticCase(
    'mul',
    'Multiply (range)',
    '1e-20',
    '1e-20',
    '0x000116C2',
    'multiply',
    'nearest',
    'subnormal result',
  ),
]

export const arithmeticExamplesFor = (
  operation: ArithmeticOperation,
): readonly ArithmeticExampleCase[] =>
  arithmeticExampleCases.filter((entry) => entry.operation === operation)
