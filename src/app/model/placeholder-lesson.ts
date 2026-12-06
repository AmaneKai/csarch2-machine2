// Static sample lesson used for the reference tour of the 32-bit register.
import { applyExponentLabels, type Lesson, type WorkItem } from '../../shared/lib/lesson'

const row = (text: string, result = false): WorkItem => ({ kind: 'row', text, result })
const empty = ['', '', '', '']
const signed = ['0', '', '', '']
const withExponent = (exponent: string) => ['0', exponent, '', '']

const lessonSteps: Lesson = {
  steps: [
    {
      name: 'Sign',
      tag: 'STEP 1',
      title: 'Pick the sign bit',
      paragraphs: [
        'The first bit tells us if the number is positive or negative.',
        'We look at the number and write 0 for positive or 1 for negative.',
      ],
      why: 'A single bit is enough, because a number is either above zero or below it.',
      moves: [
        {
          caption: 'Look at the number we want to convert.',
          items: [row('number = 12.375')],
          placed: 0,
          chips: empty,
        },
        {
          caption: 'It has no minus sign, so it is positive.',
          items: [row('number = 12.375'), row('no minus sign')],
          placed: 0,
          chips: empty,
        },
        {
          caption: 'Positive means the sign bit is 0. Place it.',
          items: [row('number = 12.375'), row('no minus sign'), row('sign = 0')],
          placed: 1,
          chips: signed,
        },
      ],
    },
    {
      name: 'Store exp',
      tag: 'STEP 2',
      title: 'Store the exponent',
      paragraphs: [
        'The exponent says how far the point slides. We add 127 to it so it never goes below zero.',
        'We then write the result in binary, one place value at a time.',
      ],
      why: 'Adding 127 means we never need a second sign bit just for the exponent.',
      moves: [
        {
          caption: 'The point slides 3 places, so the exponent is 3.',
          items: [row('1100.011 = 1.100011 × 2³')],
          placed: 1,
          chips: signed,
        },
        {
          caption: 'Add 127 to the exponent.',
          items: [row('1100.011 = 1.100011 × 2³'), row('3 + 127 = 130')],
          placed: 1,
          chips: signed,
        },
        {
          caption: '130 = 128 + 2, so the exponent bits are 10000010. Place them.',
          items: [
            row('1100.011 = 1.100011 × 2³'),
            row('3 + 127 = 130'),
            row('130 = 10000010', true),
          ],
          placed: 9,
          chips: withExponent('130'),
        },
      ],
    },
    {
      name: 'Store frac',
      tag: 'STEP 3',
      title: 'Fill in the fraction',
      paragraphs: [
        'The fraction holds the digits after the point. The leading 1 is always there, so we hide it.',
        'We copy the digits and pad the rest with zeros.',
      ],
      why: 'Hiding the leading 1 gives us one extra bit of detail for free.',
      moves: [
        {
          caption: 'Start from 1.100011 and hide the leading 1.',
          items: [row('1.100011'), row('hide the 1 → 100011')],
          placed: 9,
          chips: withExponent('130'),
        },
        {
          caption: 'Copy the six digits into the fraction.',
          items: [row('1.100011'), row('hide the 1 → 100011'), row('copied 6 of 23')],
          placed: 15,
          chips: ['0', '130', '6 / 23', ''],
        },
        {
          caption: 'Pad with 17 zeros. All 32 bits are placed.',
          items: [
            row('1.100011'),
            row('hide the 1 → 100011'),
            row('padded 17 zeros'),
            row('0x41460000', true),
          ],
          placed: 32,
          chips: ['0', '130', '23 / 23', '0x41460000'],
        },
      ],
    },
    {
      name: 'Result',
      tag: 'STEP 4',
      title: 'Read the bits as hex',
      paragraphs: [
        'Hex is a short way to write bits. Four bits make one hex digit.',
        'We group the 32 bits in fours and write each group as one digit.',
      ],
      why: 'Eight hex digits are easier to read than 32 ones and zeros.',
      moves: [
        {
          caption: 'Group the bits in fours.',
          items: [row('0100 0001 0100 0110 0000 0000 0000 0000')],
          placed: 32,
          chips: ['0', '130', '23 / 23', ''],
        },
        {
          caption: 'Each group is one hex digit.',
          items: [row('0100 0001 0100 0110 0000 0000 0000 0000'), row('0x41460000', true)],
          placed: 32,
          chips: ['0', '130', '23 / 23', '0x41460000'],
        },
      ],
    },
  ],
}

export const placeholderLesson: Lesson = lessonSteps
applyExponentLabels(placeholderLesson, 'after-bias', 1)
