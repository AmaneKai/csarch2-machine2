import { describe, expect, it } from 'vitest'
import { prepareArithLesson } from '../model/arithmetic-dispatch'
import { operandFormatOf, toOperandText } from '../model/operand-format'

const hexOf = (first: string, second: string, operation: 'add' | 'mul'): string => {
  const prepared = prepareArithLesson(
    toOperandText(first, 'hex'),
    toOperandText(second, 'hex'),
    operation,
    'nearest',
  )
  if (prepared.kind !== 'lesson') throw new Error(prepared.error)
  return prepared.lesson.hex
}

describe('Test 1 - hex operands work without the 0x prefix [Positive]', () => {
  describe('Given: the operands from ticket #1 with Hex picked', () => {
    describe('When: they are added and multiplied', () => {
      it('Then: 1 + 2 is 3 and 1 x 2 is 2', () => {
        expect(hexOf('3F800000', '40000000', 'add')).toBe('0x40400000')
        expect(hexOf('3F800000', '40000000', 'mul')).toBe('0x40000000')
      })
      it('Then: a typed prefix is not doubled', () => {
        expect(toOperandText(' 0X3F800000 ', 'hex')).toBe('0x3F800000')
      })
    })
  })
})

describe('Test 2 - the picked format decides how digits are read [Positive]', () => {
  describe('Given: eight decimal digits', () => {
    describe('When: Decimal is picked', () => {
      it('Then: they stay a decimal number', () => {
        const text = toOperandText('40000000', 'decimal')
        expect(text).toBe('40000000.00')
        expect(operandFormatOf(text)).toBe('decimal')
      })
    })
  })
})

describe('Test 3 - bad hex is rejected [Negative]', () => {
  describe.each(['3F8', '3F8000000', 'GGGGGGGG', '', '12.375'])(
    'Given: "%s" with Hex picked',
    (text) => {
      describe('When: the lesson is prepared', () => {
        it('Then: it is invalid', () => {
          const prepared = prepareArithLesson(toOperandText(text, 'hex'), '1.00', 'add', 'nearest')
          expect(prepared.kind).toBe('invalid')
        })
      })
    },
  )
})
