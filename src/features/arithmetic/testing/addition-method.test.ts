import { describe, expect, it } from 'vitest'
import { resolveArithmeticLesson } from '../index'

const resolve = (query: string) => {
  const resolved = resolveArithmeticLesson(new URLSearchParams(query), {}, 'add')
  if (!resolved.ok) throw new Error(resolved.error)
  return resolved
}

describe('Test 1 - the exact method keeps a near cancellation [Positive]', () => {
  describe('Given: 1 + -0.99999994 with the exact method', () => {
    describe('When: the lesson is resolved', () => {
      const resolved = resolve('a=1&b=-0.99999994&method=exact')
      it('Then: the result is 2^-24', () => {
        expect(resolved.lesson.hex).toBe('0x33800000')
      })
      it('Then: no operand is rounded before adding', () => {
        const names = resolved.lesson.steps.map((step) => step.name)
        expect(names).not.toContain('Round B')
        expect(names.indexOf('Add')).toBeLessThan(names.indexOf('Normalize'))
      })
    })
  })
})

describe('Test 2 - the default method rounds the shifted operand first [Positive]', () => {
  describe('Given: 1 + -0.99999994 with no method', () => {
    describe('When: the lesson is resolved', () => {
      const resolved = resolve('a=1&b=-0.99999994')
      it('Then: the result is zero and the operand rounding step is present', () => {
        expect(resolved.lesson.hex).toBe('0x00000000')
        expect(resolved.lesson.steps.map((step) => step.name)).toContain('Round B')
      })
    })
  })
})

describe('Test 3 - the exact method handles shifts of every size [Edge]', () => {
  describe('Given: operands far apart, close together and cancelling', () => {
    describe('When: the lessons are resolved', () => {
      it.each([
        ['a=10000000000&b=1', '0x501502F9'],
        ['a=16777216&b=1&mode=up', '0x4B800001'],
        ['a=3e38&b=1e-45', '0x7F61B1E6'],
        ['a=1.5&b=-1.5', '0x00000000'],
        ['a=12.375&b=0.1', '0x4147999A'],
      ])('Then: %s gives %s', (query, hex) => {
        expect(resolve(`${query}&method=exact`).lesson.hex).toBe(hex)
      })
    })
  })
})

describe('Test 4 - the decimal copy value is decimal text [Positive]', () => {
  describe('Given: 1.5 + 2.25', () => {
    describe('When: the lesson is resolved', () => {
      it('Then: the decimal value is 3.75, not the hex', () => {
        expect(resolve('a=1.5&b=2.25').copyResult.decimal).toBe('3.75')
      })
    })
  })
})
