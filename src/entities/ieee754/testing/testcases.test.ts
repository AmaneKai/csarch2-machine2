import { describe, expect, it } from 'vitest'
import { unwrapResult } from '../../../shared/testing/unwrap-result.testing'
import { arithmetic, convertDecimal, roundDemo, roundingModes } from '../index'
import {
  type ArithmeticCase,
  type ConvertCase,
  type RoundingCase,
  type TestCategory,
  type TestFunction,
  testCases,
} from './testcases'

const convertCases = testCases.filter(
  (testCase): testCase is ConvertCase => testCase.function === 'convert',
)
const roundingCases = testCases.filter(
  (testCase): testCase is RoundingCase => testCase.function === 'rounding',
)
const arithmeticCases = testCases.filter(
  (testCase): testCase is ArithmeticCase => testCase.function === 'arithmetic',
)

describe('Test 1 - the catalog is well formed [Positive]', () => {
  describe('Given: every test case id', () => {
    describe('When: the ids are collected', () => {
      it('Then: no two cases share an id', () => {
        const ids = testCases.map((testCase) => testCase.id)
        const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index)
        expect(duplicates).toEqual([])
      })
    })
  })
  const functions: TestFunction[] = ['convert', 'rounding', 'arithmetic']
  const categories: TestCategory[] = ['normal', 'special', 'edge', 'rounding-mode', 'input-format']
  describe.each(functions)('Given: the %s cases', (testFunction) => {
    describe('When: the categories are counted', () => {
      it('Then: every category has at least one case', () => {
        const present = new Set(
          testCases
            .filter((testCase) => testCase.function === testFunction)
            .map((testCase) => testCase.category),
        )
        expect([...present].sort()).toEqual([...categories].sort())
      })
    })
  })
})

describe('Test 2 - convert cases [Positive]', () => {
  describe.each(convertCases)('Given: $id - $label', (testCase) => {
    describe('When: the input is converted', () => {
      it('Then: every expected field matches', () => {
        const result = unwrapResult(convertDecimal(testCase.inputs.text, testCase.inputs.mode))
        expect({
          hex: result.hex,
          spacedBinary: result.spacedBinary,
          kind: result.kind,
          exactDecimal: result.exactDecimal,
          shortestDecimal: result.shortestDecimal,
          flags: result.flags,
        }).toEqual(testCase.expected)
      })
    })
  })
})

describe('Test 3 - rounding cases [Positive]', () => {
  describe.each(roundingCases)('Given: $id - $label', (testCase) => {
    describe('When: the input is rounded with all four methods', () => {
      it('Then: every expected field matches', () => {
        const { text, format, digits, countMode } = testCase.inputs
        const demo = unwrapResult(roundDemo(text, format, digits, countMode))
        expect({
          chop: demo.results.chop.result,
          up: demo.results.up.result,
          down: demo.results.down.result,
          nearest: demo.results.nearest.result,
          relationToHalf: demo.relationToHalf,
          kept: demo.kept,
          dropped: demo.dropped,
        }).toEqual({
          chop: testCase.expected.chop,
          up: testCase.expected.up,
          down: testCase.expected.down,
          nearest: testCase.expected.nearest,
          relationToHalf: testCase.expected.relationToHalf,
          kept: testCase.expected.kept,
          dropped: testCase.expected.dropped,
        })
        const exactDecimals = testCase.expected.exactDecimals
        for (const mode of roundingModes) {
          expect(demo.results[mode].exactDecimal).toBe(
            exactDecimals === null ? null : exactDecimals[mode],
          )
        }
      })
    })
  })
})

describe('Test 4 - arithmetic cases [Positive]', () => {
  describe.each(arithmeticCases)('Given: $id - $label', (testCase) => {
    describe('When: the operation runs', () => {
      it('Then: every expected field matches', () => {
        const { a, b, operation, mode, method } = testCase.inputs
        const result = unwrapResult(arithmetic(a, b, operation, mode, method))
        expect({
          operandHexes: result.operands.map((operand) => operand.hex),
          hex: result.hex,
          spacedBinary: result.spacedBinary,
          kind: result.kind,
          exactDecimal: result.exactDecimal,
          shortestDecimal: result.shortestDecimal,
          flags: result.flags,
        }).toEqual(testCase.expected)
      })
    })
  })
})
