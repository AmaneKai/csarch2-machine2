import { classifyRoundingInput } from '../model/rounding-context'

export type Method = 'chop' | 'up' | 'down' | 'nearest'
export const methods: Method[] = ['chop', 'up', 'down', 'nearest']

/** The sample's blocks have room for this many kept digits. */
export const keptCapacity = 4
export const droppedCells = 5

export type Decision = { tv: number; isR: boolean; tie: boolean }

/**
 * Everything the four drawings need, rebuilt from the engine's rounding context. The sample works
 * on the significand 1.xxx, so the line shows the significand and the sign is applied to the
 * neighbors. Doubles are exact here: the digits shown never exceed a few dozen bits.
 */
export type RoundingData = {
  n: number
  /**
   * The line is drawn on the significand 1.xxx, but every printed number is the real value: the
   * significand times 2 to this power. 2.345 is 1.172516 × 2¹, so the line reads 2.345, not 1.17.
   */
  exponent: number
  sign: 1 | -1
  s: number
  sv: number
  bits: string
  endless: boolean
  Lm: number
  Rm: number
  M: number
  d: number
  ticks: number[]
  min: number
  max: number
  lo: number
  hi: number
  mid: number
  /** Nothing is dropped: the value already fits, so L is the answer for every method. */
  exact: boolean
  /** The dropped part is exactly half a step, so nearest needs the even rule. */
  tie: boolean
  decisions: Record<Method, Decision>
}

const step = (n: number, value: number): number => 2 ** (Math.floor(Math.log2(value) + 1e-9) - n)
const nextUp = (n: number, value: number): number => value + step(n, value)
const prevDown = (n: number, value: number): number => {
  const exponent = Math.floor(Math.log2(value) + 1e-9)
  const isPower = Math.abs(value - 2 ** exponent) < 1e-12
  return isPower ? value - step(n, value) / 2 : value - step(n, value)
}

export const buildRoundingData = (input: string, digits: number): RoundingData | null => {
  if (digits < 1 || digits > keptCapacity) return null
  const classified = classifyRoundingInput(input, digits)
  if (classified.kind !== 'rounding') return null
  const context = classified.context
  const n = digits
  const bits = (context.keptFraction + context.droppedDigits).padEnd(n + droppedCells, '0')
  const sign = context.negative ? -1 : 1
  const M = Number.parseInt(`1${context.keptFraction}`, 2)
  const scale = 2 ** n
  const Lm = M / scale
  const Rm = (M + 1) / scale
  let d = 0
  context.droppedDigits.split('').forEach((digit, index) => {
    if (digit === '1') d += 2 ** -(index + 1)
  })
  if (context.droppedMore && context.droppedDigits.length > 0)
    d += 2 ** -(context.droppedDigits.length + 1)
  const s = Lm + d / scale

  const ticksUp: number[] = [Lm, Rm]
  let walker = Lm
  for (let count = 0; count < 4; count += 1) {
    walker = prevDown(n, walker)
    ticksUp.unshift(walker)
  }
  walker = Rm
  for (let count = 0; count < 3; count += 1) {
    walker = nextUp(n, walker)
    ticksUp.push(walker)
  }
  const ticks = sign > 0 ? ticksUp : ticksUp.map((value) => -value).reverse()
  const lo = sign > 0 ? Lm : -Rm
  const hi = sign > 0 ? Rm : -Lm

  const decide = (method: Method): Decision => {
    if (context.exact) {
      return { tv: sign * Lm, isR: false, tie: false }
    }
    let tv: number
    if (method === 'chop') tv = sign > 0 ? lo : hi
    else if (method === 'up') tv = hi
    else if (method === 'down') tv = lo
    else {
      const tie = Math.abs(d - 0.5) < 1e-9
      const nearer = tie ? (M % 2 === 0 ? 'L' : 'R') : d < 0.5 ? 'L' : 'R'
      const magnitude = nearer === 'L' ? Lm : Rm
      tv = sign > 0 ? magnitude : -magnitude
    }
    return {
      tv,
      isR: Math.abs(Math.abs(tv) - Rm) < 1e-9,
      tie: method === 'nearest' && Math.abs(d - 0.5) < 1e-9,
    }
  }
  const decisions = Object.fromEntries(methods.map((method) => [method, decide(method)])) as Record<
    Method,
    Decision
  >
  for (const method of methods) {
    if (context.results[method].incremented !== decisions[method].isR && !context.exact) {
      throw new Error(`Internal error: station rounding for ${method} differs from the core`)
    }
  }
  return {
    n,
    exponent: context.exponent,
    sign,
    s,
    sv: sign * s,
    bits,
    endless: context.droppedMore,
    Lm,
    Rm,
    M,
    d,
    ticks,
    min: ticks[0],
    max: ticks[ticks.length - 1],
    lo,
    hi,
    mid: (lo + hi) / 2,
    exact: context.exact,
    tie: !context.exact && Math.abs(d - 0.5) < 1e-9,
    decisions,
  }
}
