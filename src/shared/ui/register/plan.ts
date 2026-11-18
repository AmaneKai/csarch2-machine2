import { timing } from '../../lib/motion'
import { bitCount } from './iso'

export type TransitionKind = 'enter' | 'leave'
export type PlannedTransition = { id: number; kind: TransitionKind; delay: number }

const lastExponentBit = 8

const assertPlaced = (placed: number): void => {
  if (!Number.isInteger(placed) || placed < 0 || placed > bitCount) {
    throw new RangeError(`placed must be an integer from 0 to ${bitCount}, got ${placed}.`)
  }
}

const enterStepFor = (bit: number): number =>
  bit <= lastExponentBit
    ? timing.enterStaggerSignAndExponentMilliseconds
    : timing.enterStaggerFractionMilliseconds

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from }, (_, offset) => from + offset)

export const planTransition = (previousPlaced: number, nextPlaced: number): PlannedTransition[] => {
  assertPlaced(previousPlaced)
  assertPlaced(nextPlaced)
  if (previousPlaced === nextPlaced) return []
  if (nextPlaced > previousPlaced) {
    return range(previousPlaced, nextPlaced).map((id, position) => ({
      id,
      kind: 'enter',
      delay: position * enterStepFor(id),
    }))
  }
  return range(nextPlaced, previousPlaced).map((id, position) => ({
    id,
    kind: 'leave',
    delay: position * timing.leaveStaggerMilliseconds,
  }))
}
