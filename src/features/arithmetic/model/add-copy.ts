// Lesson text for the addition steps, with {placeholders} filled from the computed values.
import { modeLabels } from '../../../entities/lesson'
import { fillTemplate } from '../../../shared/lib/lesson'

export type AddCopyValues = {
  low: string
  high: string
  shift: number
  mode: keyof typeof modeLabels
  e: number
  biased: number
  noun?: 'sum' | 'product'
}

export const addCopy = {
  operands: {
    title: 'Read both numbers',
    paragraphs: [
      'Each number has a sign, an exponent and a fraction.',
      'Put the hidden 1 back in front of the fraction. That gives the significand.',
    ],
    why: 'To add numbers, we need their true size, not just the stored bits.',
  },
  align: {
    title: 'Line up the exponents',
    paragraphs: [
      'Numbers can only be added when their place values match.',
      'Shift the smaller number right. Each place shifted adds 1 to its exponent.',
    ],
    why: 'Shifting changes place values, not the number. Digits pushed past 24 places do not fit. The next step deals with them.',
  },
  alignExact: {
    title: 'Line up the exponents',
    paragraphs: [
      'Numbers can only be added when their place values match.',
      'Shift the smaller number right. Each place shifted adds 1 to its exponent.',
    ],
    why: 'Shifting changes place values, not the number. The exact method keeps every digit, so it rounds only once, after adding.',
  },
  roundOperand: {
    title: 'Round {low} back to 24 digits',
    paragraphs: [
      'This machine keeps only 24 digits. It has no guard, round or sticky bits.',
      'The digits that fell off {low} are rounded away now. The mode is {mode}.',
    ],
    why: 'Rounding the shifted number first can lose a little more than rounding once at the end. That is the cost of no extra bits.',
  },
  add: {
    title: 'Add the significands',
    paragraphs: [
      'This is school addition in base 2. Work from the right and carry when a column reaches 2.',
      'If the signs differ, subtract the smaller from the larger.',
    ],
    why: 'The exponents now match, so adding the significands adds the numbers.',
  },
  normalize: {
    title: 'Slide the point back in front of the first 1',
    paragraphs: [
      'The sum can have two digits in front of the point, or none. A carry makes it one place too big.',
      'Slide the point to just after the first 1. Each place changes the exponent by 1.',
    ],
    why: 'Every number needs the same shape before we store it. Subtracting nearly equal numbers leaves leading zeros. This is called cancellation.',
  },
  round: {
    title: 'Cut to 24 digits and round',
    paragraphs: [
      'The sum can have 25 digits. The field holds 23 after the leading 1.',
      'The rounding mode is {mode}. We look at the dropped digits and decide.',
    ],
    why: 'Both numbers fit in 24 digits, but a carry can make the sum 25 digits long.',
  },
  exponent: {
    title: 'Store the exponent {e} using a bias',
    paragraphs: [
      'The {noun} has the exponent {e}. The machine stores {e} + 127 = {biased}. The number 127 is the bias.',
      'To write {biased} in 8 bits, test each place value from 128 down to 1. If it fits, write 1 and subtract.',
    ],
    why: 'The exponent can be negative, like 2⁻³. Adding 127 keeps the stored number at 0 or more.',
  },
  fraction: {
    title: 'Keep the digits after the point',
    paragraphs: [
      'The {noun} now starts with 1. The machine does not store it. It is the hidden bit.',
      'Copy the digits into the 23-bit field. Fill the rest with zeros.',
    ],
    why: 'The hidden 1 gives 24 bits of detail while storing only 23.',
  },
  result: {
    title: 'Read the 32 bits as hex',
    paragraphs: [
      'Hex is a short way to write bits. Four bits make one hex digit.',
      'Add the place values 8, 4, 2, 1 that have a 1. The total is the hex digit.',
    ],
    why: 'Eight hex digits are easier to read and copy than 32 ones and zeros.',
  },
  zero: {
    title: 'The result is exactly zero',
    paragraphs: [
      'Two numbers of equal size and opposite sign cancel.',
      'The sign of a zero result depends on the mode. Most modes give +0. Round down gives -0.',
    ],
    why: 'This is the IEEE rule, and the core follows it.',
  },
  subnormalRange: {
    title: 'Shift into the subnormal range',
    paragraphs: [
      'The exponent is too small for a normal number. The lowest exponent is -126.',
      'Shift right until the exponent is -126. Keep every bit that falls off. Then round.',
    ],
    why: 'Subnormal numbers give up digits so the exponent never drops below -126.',
  },
  roundSubnormal: {
    title: 'Round at the subnormal position',
    paragraphs: [
      'Here each stored number counts steps of 2⁻¹⁴⁹. The kept digits form that count.',
      'The rounding mode is {mode}. We look at the dropped part and decide.',
    ],
    why: 'Rounding picks one of the two nearest whole counts.',
  },
} as const

// Replaces each {name} in a template with its value.
export const fillAdd = (template: string, values: AddCopyValues): string =>
  fillTemplate(template, {
    low: values.low,
    high: values.high,
    shift: String(values.shift),
    mode: modeLabels[values.mode],
    e: String(values.e),
    biased: String(values.biased),
    noun: values.noun ?? 'sum',
  })
