export const roundingCopy = {
  binary: {
    title: 'Write the number in binary',
    paragraphs: [
      'Computers keep numbers as binary digits, or bits. We write {abs} as 1.xxx × 2^{e}.',
      'We keep {digits} {digitWord} after the point. The digits after that are dropped.',
    ],
    why: 'Rounding only matters when a number has more digits than the format can hold.',
  },
  neighbors: {
    title: 'Find the two nearest numbers that fit',
    paragraphs: [
      'Only some numbers fit in {digits} {digitWord}. The exact value is pulled to one of the two nearest numbers.',
      'The lower one is L. The higher one is R. They are one step apart, and the step is 2^{q}.',
    ],
    why: 'No other number that fits lies between L and R. So the answer must be L or R.',
  },
  middle: {
    title: 'Find the middle and compare',
    paragraphs: [
      'The middle M sits halfway between L and R. We compare the dropped digits with half.',
      'Half means 1000… after the kept digits. The dropped digits are below half, exactly half, or above half.',
    ],
    why: 'Which side of the middle the value sits on decides the nearest neighbor.',
  },
  chop: {
    title: 'Chopping: cut toward zero',
    paragraphs: [
      'Chopping throws the dropped digits away. The value moves toward zero.',
      'A positive number moves down. A negative number moves up.',
    ],
    why: 'Chopping is the simplest rule. It never makes the number bigger in size.',
  },
  up: {
    title: 'Round up: toward plus infinity',
    paragraphs: [
      'Round up always picks the higher neighbor R, unless the value is exact.',
      'For a negative number, the higher neighbor is the one closer to zero.',
    ],
    why: 'Round up never gives an answer below the exact value.',
  },
  down: {
    title: 'Round down: toward minus infinity',
    paragraphs: [
      'Round down always picks the lower neighbor L, unless the value is exact.',
      'For a negative number, the lower neighbor is the one farther from zero.',
    ],
    why: 'Round down never gives an answer above the exact value.',
  },
  nearest: {
    title: 'Round to nearest, ties to even',
    paragraphs: [
      'Pick the neighbor that is closer to the exact value.',
      'If the dropped digits are exactly half, pick the neighbor whose last bit is 0.',
    ],
    why: 'Always rounding the same way would drift the answer. Ties to even evens out the errors.',
  },
  nearMiss: {
    title: 'A near miss is not a tie',
    paragraphs: [
      'Ties to even only applies when the dropped part is exactly half.',
      'Nudge the value a hair past half, and the nearer neighbor wins instead.',
    ],
    why: 'Even does not always win. Being closer to a neighbor always beats being even.',
  },
  nothing: {
    title: 'Nothing to round',
    paragraphs: [
      '{abs} fits in {digits} {digitWord} exactly. No digits are dropped.',
      'With nothing to drop, every rounding method gives the same answer.',
    ],
    why: 'Rounding only changes a number that does not fit.',
  },
  compare: {
    title: 'Compare the four methods',
    paragraphs: [
      'Here are all four results side by side.',
      'Methods that give a different answer from round to nearest are highlighted.',
    ],
    why: 'Different rules can give different answers, so always know which one is used.',
  },
} as const

export const methodLabels = {
  chop: 'Chop (toward zero)',
  up: 'Round up (toward +∞)',
  down: 'Round down (toward −∞)',
  nearest: 'Nearest, ties to even',
} as const
