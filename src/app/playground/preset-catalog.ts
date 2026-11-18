import {
  type ArithmeticCase,
  type ConvertCase,
  type RoundingCase,
  testCases,
} from '../../entities/ieee754/testing/testcases'
import type { Preset } from './section-types'

function describePreset(testCase: { id: string; label: string }): Pick<Preset, 'id' | 'label'> {
  return { id: testCase.id, label: `${testCase.id} - ${testCase.label}` }
}

export const convertPresets: Preset[] = testCases
  .filter((testCase): testCase is ConvertCase => testCase.function === 'convert')
  .map((testCase) => ({
    ...describePreset(testCase),
    values: { input: testCase.inputs.text, mode: testCase.inputs.mode },
  }))

export const roundingPresets: Preset[] = testCases
  .filter((testCase): testCase is RoundingCase => testCase.function === 'rounding')
  .map((testCase) => ({
    ...describePreset(testCase),
    values: {
      input: testCase.inputs.text,
      format: testCase.inputs.format,
      digits: String(testCase.inputs.digits),
      countMode: testCase.inputs.countMode,
    },
  }))

export const arithmeticPresets: Preset[] = testCases
  .filter((testCase): testCase is ArithmeticCase => testCase.function === 'arithmetic')
  .map((testCase) => ({
    ...describePreset(testCase),
    values: {
      a: testCase.inputs.a.text,
      aFormat: testCase.inputs.a.format,
      b: testCase.inputs.b.text,
      bFormat: testCase.inputs.b.format,
      operation: testCase.inputs.operation,
      mode: testCase.inputs.mode,
      method: testCase.inputs.method,
    },
  }))
