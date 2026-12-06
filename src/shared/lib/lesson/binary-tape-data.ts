// Raw rows for the halving (whole part) and doubling (fraction part) conversions, with limits for long runs.
export const significantDigitLimit = 24
export const collapseLimit = 8
export const collapseHead = 3
export const collapseTail = 3
export const maximumNormalizeMoves = 6
const maximumDoublingRows = 400

export type HalvingRow = { number: bigint; quotient: bigint; remainder: 0 | 1 }
export type DoublingRow = { before: string; product: string; digit: 0 | 1 }
export type GapRow = { gap: number }
export type Collapsed<Item> = (Item | GapRow)[]

export type DoublingResult = {
  rows: DoublingRow[]
  digits: string
  endedExactly: boolean
  skipped: boolean
}

export type NormalizationPlan = {
  digits: string
  pointIndex: number
  places: number
  direction: 'left' | 'right'
  exponent: number
}

export const isGap = <Item extends object>(entry: Item | GapRow): entry is GapRow => 'gap' in entry

export const collapseRows = <Item>(
  rows: Item[],
  head: number = collapseHead,
  tail: number = collapseTail,
): Collapsed<Item> => {
  if (rows.length <= collapseLimit || rows.length <= head + tail + 1) return rows
  const gap: GapRow = { gap: rows.length - head - tail }
  return [...rows.slice(0, head), gap, ...rows.slice(rows.length - tail)]
}

export const halvingRows = (whole: bigint): HalvingRow[] => {
  if (whole < 0n) throw new RangeError('halvingRows needs a non-negative whole number.')
  const rows: HalvingRow[] = []
  let current = whole
  while (current > 0n) {
    const quotient = current / 2n
    rows.push({ number: current, quotient, remainder: current % 2n === 1n ? 1 : 0 })
    current = quotient
  }
  return rows
}

export const bitsFromHalving = (rows: HalvingRow[]): string =>
  rows.length === 0
    ? '0'
    : rows
        .map((row) => row.remainder)
        .reverse()
        .join('')

const decimalPlaces = (denominator: bigint): number | null => {
  const text = denominator.toString()
  return /^10*$/.test(text) ? text.length - 1 : null
}

export const decimalText = (numerator: bigint, denominator: bigint): string => {
  const places = decimalPlaces(denominator)
  if (places === null) return `${numerator}/${denominator}`
  const whole = numerator / denominator
  const remainder = numerator % denominator
  if (remainder === 0n) return `${whole}`
  const digits = remainder.toString().padStart(places, '0').replace(/0+$/, '')
  return `${whole}.${digits}`
}

export const decimalTextWithPoint = (numerator: bigint, denominator: bigint): string => {
  const text = decimalText(numerator, denominator)
  return text.includes('.') || text.includes('/') ? text : `${text}.0`
}

export const doublingRows = (
  numerator: bigint,
  denominator: bigint,
  startingSignificant: number,
): DoublingResult => {
  if (denominator <= 0n || numerator < 0n || numerator >= denominator) {
    throw new RangeError('doublingRows needs a fraction from 0 up to but not including 1.')
  }
  const rows: DoublingRow[] = []
  let current = numerator
  let significant = startingSignificant
  while (current !== 0n && significant < significantDigitLimit) {
    if (rows.length >= maximumDoublingRows) throw new Error('Too many doubling rows.')
    const product = current * 2n
    const digit = product >= denominator ? 1 : 0
    rows.push({
      before: decimalTextWithPoint(current, denominator),
      product: decimalTextWithPoint(product, denominator),
      digit,
    })
    current = digit === 1 ? product - denominator : product
    if (significant > 0 || digit === 1) significant += 1
  }
  return {
    rows,
    digits: rows.map((row) => row.digit).join(''),
    endedExactly: current === 0n,
    skipped: current !== 0n && rows.length === 0,
  }
}

export const planNormalization = (wholeBits: string, fractionDigits: string): NormalizationPlan => {
  if (wholeBits !== '0') {
    const places = wholeBits.length - 1
    return {
      digits: wholeBits + fractionDigits,
      pointIndex: wholeBits.length,
      places,
      direction: 'left',
      exponent: places,
    }
  }
  const firstOne = fractionDigits.indexOf('1')
  if (firstOne === -1) throw new Error('Cannot normalize a number with no 1 digit.')
  return {
    digits: `0${fractionDigits}`,
    pointIndex: 1,
    places: firstOne + 1,
    direction: 'right',
    exponent: -(firstOne + 1),
  }
}

export const shiftedText = (plan: NormalizationPlan, shift: number): string => {
  if (!Number.isInteger(shift) || shift < 0 || shift > plan.places) {
    throw new RangeError(`shift must be from 0 to ${plan.places}.`)
  }
  const point = plan.direction === 'left' ? plan.pointIndex - shift : plan.pointIndex + shift
  const whole = plan.digits.slice(0, point).replace(/^0+/, '') || '0'
  const fraction = plan.digits.slice(point)
  return fraction === '' ? whole : `${whole}.${fraction}`
}

export const significantBits = (plan: NormalizationPlan): string =>
  plan.digits.slice(plan.digits.indexOf('1'))

export type ExponentTest = { place: number; before: number; bit: 0 | 1; after: number }

export const exponentPlaceValues: readonly number[] = [128, 64, 32, 16, 8, 4, 2, 1]

export const exponentTests = (biased: number): ExponentTest[] => {
  if (!Number.isInteger(biased) || biased < 0 || biased > 255) {
    throw new RangeError('A stored exponent is an integer from 0 to 255.')
  }
  let left = biased
  return exponentPlaceValues.map((place) => {
    const before = left
    const bit = before >= place ? 1 : 0
    left = bit === 1 ? before - place : before
    return { place, before, bit, after: left }
  })
}
