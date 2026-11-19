import type { Step } from '../../../../shared/lib/lesson'
import type { Station, StationId } from './station-plan'

type Copy = { title: string; paragraphs: [string, string]; why: string }

/**
 * Guide text per station. The guide explains the idea; the stage shows the numbers, so no
 * sentence here repeats a label that the stage already draws.
 */
const copyById: Record<StationId, Copy> = {
  align: {
    title: 'Make the exponents equal',
    paragraphs: [
      'Two numbers can only be added digit by digit when their point sits in the same place.',
      'The machine shifts the number with the smaller exponent to the right until the exponents match.',
    ],
    why: 'Shifting right by one place doubles the exponent weight, so the value stays the same.',
  },
  add: {
    title: 'Add column by column',
    paragraphs: [
      'With the exponents equal, the significands line up. Each column adds its two digits plus any carry.',
      'Different signs mean a subtraction: the smaller size is taken from the larger and the larger keeps its sign.',
    ],
    why: 'A carry out of the top column adds one digit in front of the point.',
  },
  'sign-exponent': {
    title: 'Sign and exponent first',
    paragraphs: [
      'The result is negative when exactly one number is negative.',
      'The exponents add, because multiplying powers of two adds their exponents.',
    ],
    why: 'These two parts of the result are known before any digit is multiplied.',
  },
  multiply: {
    title: 'Multiply the significands',
    paragraphs: [
      'Every 1 digit of the second number adds one shifted copy of the first number.',
      'Adding all the copies gives an exact product with twice as many digits.',
    ],
    why: 'Nothing is lost here. The product is exact and is rounded only once, later.',
  },
  normalize: {
    title: 'Put one 1 before the point',
    paragraphs: [
      'A normal significand always has exactly one 1 before the point.',
      'Move the point left or right until that is true. Each move changes the exponent by 1.',
    ],
    why: 'Cancelling digits in a subtraction can need a long move to the left.',
  },
  round: {
    title: 'Round once',
    paragraphs: [
      'Only 24 digits fit. The digits that do not fit are compared with one half.',
      'The mode picks the lower or the upper neighbor. A tie goes to the even neighbor.',
    ],
    why: 'If every kept digit is 1 and the round goes up, the digits become 1000…0 and the exponent goes up by 1.',
  },
  special: {
    title: 'A special case',
    paragraphs: [
      'Zero, infinity and NaN follow fixed rules, so the machines are skipped.',
      'The rule decides the result directly.',
    ],
    why: 'These cases have no significand work to show.',
  },
}

export const stationStepOf = (station: Station): Step => {
  const copy = copyById[station.id]
  return {
    name: station.name,
    tag: station.name,
    title: copy.title,
    paragraphs: copy.paragraphs,
    why: copy.why,
    moves: station.moves.map((caption) => ({
      caption,
      items: [],
      placed: 0,
      chips: ['', '', '', ''],
    })),
  }
}
