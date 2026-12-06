// Lesson text for the conversion steps.
import type { RoundingMode } from '../../../entities/ieee754'
import {
  exponentStepCopy,
  modeLabels,
  resultStepCopy,
  signStepCopy,
} from '../../../entities/lesson'
import { fillTemplate } from '../../../shared/lib/lesson'

export type CopyValues = {
  value: string
  abs: string
  e: number
  biased: number
  n: number
  mode: RoundingMode
}

export type StepCopy = { title: string; paragraphs: [string, string]; why: string }

export { modeLabels }

export const convertCopy = {
  sign: signStepCopy,
  toBinary: {
    title: 'Turn {abs} into binary, one digit at a time',
    paragraphs: [
      'Binary uses only 0 and 1. The whole part and the fraction part use different methods.',
      'Halve the whole part again and again. Double the fraction part again and again.',
    ],
    why: 'Each digit says if a place value is used. The places are 8, 4, 2, 1, then ½, ¼, ⅛.',
  },
  normalize: {
    title: 'Slide the point until one 1 is in front',
    paragraphs: [
      'Science class does this too: 5200 = 5.2 × 10³. Here the base is 2, not 10.',
      'Each move of the point is one power of 2. We moved {n} places, so we write × 2^{e}.',
    ],
    why: 'Every number gets the same shape. The machine then stores only the digits and the count.',
  },
  round: {
    title: 'Cut to 24 digits and round',
    paragraphs: [
      'The field holds 23 digits after the leading 1. This number has more digits.',
      'The rounding mode is {mode}. We look at the dropped digits and decide.',
    ],
    why: 'Rounding picks one of the two nearest numbers the 32 bits can hold.',
  },
  exponent: exponentStepCopy,
  fraction: {
    title: 'Keep the digits after the point',
    paragraphs: [
      'A normal number always starts with 1. The machine does not store it. It is the hidden bit.',
      'Copy the digits into the 23-bit field. Fill the rest with zeros.',
    ],
    why: 'The hidden 1 gives 24 bits of detail while storing only 23.',
  },
  result: resultStepCopy,
} as const

export const fillCopy = (template: string, values: CopyValues): string =>
  fillTemplate(template, {
    value: values.value,
    abs: values.abs,
    e: String(values.e),
    biased: String(values.biased),
    n: String(values.n),
    mode: modeLabels[values.mode],
  })
