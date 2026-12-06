// Lesson text for the special-value steps (zero, subnormal, Infinity, NaN).
export const signStepCopy = {
  title: 'Is the number positive or negative?',
  paragraphs: [
    'The first bit is the sign. A 0 means plus. A 1 means minus.',
    '{value} has no minus sign, so the sign bit is 0.',
  ],
  negativeSecond: '{value} has a minus sign, so the sign bit is 1.',
  why: 'A number is either plus or minus. Two choices need only one bit.',
} as const

export const exponentStepCopy = {
  title: 'Store the count {e} using a bias',
  paragraphs: [
    'The machine stores {e} + 127 = {biased}. The number 127 is the bias.',
    'To write {biased} in 8 bits, test each place value from 128 down to 1. If it fits, write 1 and subtract.',
  ],
  why: 'The count can be negative, like 2⁻³. Adding 127 keeps the stored number at 0 or more, so no minus sign is needed.',
} as const

export const resultStepCopy = {
  title: 'Read the 32 bits as hex',
  paragraphs: [
    'Hex is a short way to write bits. Four bits make one hex digit.',
    'Add the place values 8, 4, 2, 1 that have a 1. The total is the hex digit.',
  ],
  why: 'Eight hex digits are easier to read and copy than 32 ones and zeros.',
} as const

export const specialCopy = {
  signSecond: {
    zeroPlus: 'Zero can have a sign. {value} is plus zero, so the sign bit is 0.',
    zeroMinus: 'Zero can have a sign. {value} is minus zero, so the sign bit is 1.',
    infinityPlus: 'Infinity has a sign too. {value} is plus infinity, so the sign bit is 0.',
    infinityMinus: 'Infinity has a sign too. {value} is minus infinity, so the sign bit is 1.',
    nan: 'NaN means not a number, and it has no sign. The core stores sign bit 0.',
  },
  exponentField: {
    zero: {
      title: 'Zero uses exponent field 0',
      paragraphs: [
        'The exponent field is 8 bits. For zero, every bit is 0.',
        'Find the zero row in the table. Then test each place value from 128 down to 1.',
      ],
      why: 'A field of all zeros marks zero and subnormal numbers.',
    },
    infinity: {
      title: 'Infinity uses exponent field 255',
      paragraphs: [
        'The exponent field is 8 bits. For infinity, every bit is 1, which makes 255.',
        'Find the infinity row in the table. Then test each place value from 128 down to 1.',
      ],
      why: 'All ones in the exponent field is kept for infinity and NaN.',
    },
    nan: {
      title: 'NaN uses exponent field 255',
      paragraphs: [
        'NaN means not a number. It uses the same exponent field as infinity: all ones.',
        'Find the NaN row in the table. The fraction field tells infinity and NaN apart.',
      ],
      why: 'No normal number uses this exponent field, so a machine can spot NaN at once.',
    },
    subnormal: {
      title: 'A subnormal number has exponent field 0',
      paragraphs: [
        'The exponent field of a subnormal number is always 0. This is how the format marks it.',
        'Find the subnormal row in the table. Then test each place value from 128 down to 1.',
      ],
      why: 'With exponent field 0 and no hidden 1, the format reaches numbers below the smallest normal number.',
    },
    subnormalCarry: {
      title: 'The carry makes the exponent field 1',
      paragraphs: [
        'The count reached 2^23, so the number is the smallest normal number.',
        'Find the normal row in the table. Then test each place value from 128 down to 1.',
      ],
      why: 'The carry turned a subnormal number into a normal one.',
    },
    subnormalZero: {
      title: 'The exponent field is 0',
      paragraphs: [
        'The rounded count is 0, so the result is zero. Zero has exponent field 0.',
        'Find the zero row in the table. Then test each place value from 128 down to 1.',
      ],
      why: 'A field of all zeros marks zero and subnormal numbers.',
    },
  },
  fractionField: {
    zero: {
      title: 'Zero has a fraction of all zeros',
      paragraphs: [
        'The fraction field is 23 bits. For zero, every bit is 0.',
        'There are no digits to copy. Fill all 23 places with zeros.',
      ],
      why: 'Zeros in both fields are the only way to write zero.',
    },
    infinity: {
      title: 'Infinity has a fraction of all zeros',
      paragraphs: [
        'The fraction field is 23 bits. For infinity, every bit is 0.',
        'There are no digits to copy. Fill all 23 places with zeros.',
      ],
      why: 'A fraction of zero tells infinity apart from NaN.',
    },
    nan: {
      title: 'NaN has a fraction that is not all zeros',
      paragraphs: [
        'A fraction that is not all zeros makes the number NaN. A first bit of 1 means a quiet NaN.',
        'A quiet NaN passes through calculations without a warning. The core uses 1 followed by 22 zeros.',
      ],
      why: 'Any non-zero fraction means NaN, so the first bit is free to say if it is quiet.',
    },
    largest: {
      title: 'The largest number has a fraction of all ones',
      paragraphs: [
        'The fraction field is 23 bits. For the largest number, every bit is 1.',
        'Copy all 23 digits. No zeros are needed.',
      ],
      why: 'All ones in the fraction gives the biggest value for exponent field 254.',
    },
    subnormal: {
      title: 'Write the count in the fraction field',
      paragraphs: [
        'A subnormal number has no hidden 1. The fraction field holds the count directly.',
        'Halve the count again and again. Read the remainders from the bottom up. Pad on the left with zeros.',
      ],
      why: 'The count is a whole number of the smallest steps, so plain binary is enough.',
    },
    subnormalCarry: {
      title: 'The fraction is all zeros',
      paragraphs: [
        'The count reached 2^23, so it no longer fits in 23 bits.',
        'The fraction field is all zeros now. The exponent field takes the carry.',
      ],
      why: 'A carry out of the fraction moves into the exponent field.',
    },
    subnormalZero: {
      title: 'The count is 0, so the fraction is all zeros',
      paragraphs: [
        'Rounding left a count of 0. There are no steps to store.',
        'Fill all 23 places with zeros.',
      ],
      why: 'A count of 0 is the same as zero.',
    },
  },
  tooBig: {
    title: 'Too big for the format',
    paragraphs: [
      'A number above the largest normal number causes overflow. The largest is about 3.4028235 × 10^38.',
      '{value} is larger than that. The format has no bigger normal number to store.',
    ],
    why: 'Overflow is a sign that the exact answer cannot be stored.',
  },
  chooseByMode: {
    title: 'Choose the answer by the rounding mode',
    paragraphs: [
      'After overflow there are two answers: infinity or the largest normal number.',
      'The mode and the sign decide which one. Round to nearest always picks infinity.',
    ],
    why: 'Modes that round toward zero stop at the largest number. The others may go to infinity.',
  },
  tooSmall: {
    title: 'Too small for a normal number',
    paragraphs: [
      'A normal number starts with a hidden 1. The smallest normal number is about 1.1754944 × 10^-38.',
      '{value} is smaller. Below it, the exponent field is 0 and there is no hidden 1. These are subnormal numbers.',
    ],
    why: 'Subnormal numbers let values shrink toward zero slowly, instead of jumping to zero.',
  },
  scale: {
    title: 'Count the smallest steps',
    paragraphs: [
      'The smallest step is 2^-149. Every subnormal number is a whole number of these steps.',
      'Divide the value by 2^-149 to get the count.',
    ],
    why: 'The fraction field holds the count, so the count must fit in 23 bits.',
  },
  roundCount: {
    title: 'Round the count to a whole number',
    paragraphs: [
      'The count is not a whole number. The format can only store whole steps.',
      'The rounding mode is {mode}. We look at the dropped part and decide.',
    ],
    why: 'Rounding picks one of the two nearest whole counts.',
  },
  tooSmallEvenSubnormal: {
    title: 'Too small even for a subnormal',
    paragraphs: [
      'The smallest subnormal number is about 1.4012985 × 10^-45. Anything much smaller causes underflow.',
      '{value} is at most half of that. The rounding mode decides between 0 and the smallest subnormal.',
    ],
    why: 'Underflow means the exact answer is too small to store without rounding.',
  },
} as const
