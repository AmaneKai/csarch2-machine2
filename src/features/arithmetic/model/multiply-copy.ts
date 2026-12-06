// Lesson text for the multiplication steps.
import { addCopy } from './add-copy'

export const multiplyCopy = {
  sign: {
    title: 'Find the sign',
    paragraphs: [
      'Two numbers with the same sign give a plus. Two numbers with different signs give a minus.',
      'In bits this is XOR: 0 and 0 give 0, and 1 and 1 give 0. 0 and 1 give 1.',
    ],
    why: 'The sign of a product depends only on the two signs, not on the sizes.',
  },
  exponents: {
    title: 'Add the exponents',
    paragraphs: [
      'Multiplying adds exponents: 2³ × 2² = 2⁵.',
      'Each stored exponent includes the bias 127. Adding both counts it twice, so subtract 127 once.',
    ],
    why: 'Subtracting the bias once keeps the stored exponent in the same form.',
  },
  multiply: {
    title: 'Multiply the significands',
    paragraphs: [
      'This is school long multiplication in base 2. Each 1 in the bottom number copies the top number, shifted.',
      'Each 0 adds nothing, so skip it. Add all the copies to get the product.',
    ],
    why: 'A 24-bit number times a 24-bit number gives up to 48 bits. We round once, later.',
  },
  normalize: {
    title: addCopy.normalize.title,
    paragraphs: [
      'The product is at least 1 and below 4. If it is 2 or more, shift right 1 and add 1 to the exponent.',
      'Slide the point to just after the first 1. Each place changes the exponent by 1.',
    ],
    why: addCopy.normalize.why,
  },
} as const
