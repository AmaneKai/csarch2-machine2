import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  additionMethodSchema,
  arithmeticOperationSchema,
  digitCountModeSchema,
  numberFormatSchema,
  operandFormatSchema,
  parseEnumWithFallback,
  parseOptionalNumberText,
  parseWithSchema,
  roundingModeSchema,
  stepParamSchema,
} from '../schemas'

describe('Test 1 - boundary enum schemas accept valid values and reject invalid ones [Positive]', () => {
  describe('Given: the enum schemas', () => {
    describe('When: valid and invalid values are checked', () => {
      it('Then: valid literals pass and unknown strings fall back safely', () => {
        expect(roundingModeSchema.parse('nearest')).toBe('nearest')
        expect(numberFormatSchema.parse('binary')).toBe('binary')
        expect(digitCountModeSchema.parse('sig')).toBe('sig')
        expect(operandFormatSchema.parse('hex')).toBe('hex')
        expect(additionMethodSchema.parse('no-grs')).toBe('no-grs')
        expect(arithmeticOperationSchema.parse('mul')).toBe('mul')
        expect(parseEnumWithFallback(roundingModeSchema, 'banana', 'nearest')).toBe('nearest')
        expect(parseEnumWithFallback(roundingModeSchema, null, 'chop')).toBe('chop')
      })
    })
  })
})

describe('Test 2 - stepParamSchema parses positive step indices [Positive]', () => {
  describe('Given: raw step path segments', () => {
    describe('When: parsed with stepParamSchema', () => {
      it('Then: missing defaults to 1, positive integers pass, and 0 or non-digits fail', () => {
        expect(parseWithSchema(stepParamSchema, undefined)).toEqual({ ok: true, value: 1 })
        expect(parseWithSchema(stepParamSchema, '')).toEqual({ ok: true, value: 1 })
        expect(parseWithSchema(stepParamSchema, '4')).toEqual({ ok: true, value: 4 })
        expect(parseWithSchema(stepParamSchema, '0').ok).toBe(false)
        expect(parseWithSchema(stepParamSchema, 'abc').ok).toBe(false)
      })
    })
  })
})

describe('Test 3 - parseWithSchema returns readable failure Results [Negative]', () => {
  describe('Given: a strict object schema', () => {
    describe('When: bad input is parsed', () => {
      it('Then: it returns an ok: false Result without throwing', () => {
        const schema = z.object({ label: z.string().min(1, 'Label is required.') })
        expect(parseWithSchema(schema, { label: '' })).toEqual({
          ok: false,
          error: 'Label is required.',
        })
        expect(parseOptionalNumberText(null, 23)).toBe(23)
        expect(Number.isNaN(parseOptionalNumberText('', 23))).toBe(true)
        expect(parseOptionalNumberText('5', 23)).toBe(5)
      })
    })
  })
})
