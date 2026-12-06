// Geometry for the rounding number line: maps values to x positions and spaces tick labels.
export type TickRole = 'L' | 'R' | 'both' | null

export type Tick = {
  bits: number
  value: number
  bitsLabel: string
  valueLabel: string
  role: TickRole
}

export const lineLeft = 30
export const lineRight = 370

// Linear interpolation of a value between minimum and maximum onto the pixel range left..right.
export const positionOf = (
  value: number,
  minimum: number,
  maximum: number,
  left: number,
  right: number,
): number => {
  if (!Number.isFinite(value) || !Number.isFinite(minimum) || !Number.isFinite(maximum)) {
    throw new RangeError('positionOf needs finite numbers.')
  }
  if (maximum < minimum) throw new RangeError('maximum must not be below minimum.')
  if (maximum === minimum) return (left + right) / 2
  return left + ((value - minimum) / (maximum - minimum)) * (right - left)
}

export const layoutTicks = (
  ticks: Tick[],
  left: number = lineLeft,
  right: number = lineRight,
): number[] => {
  if (ticks.length === 0) return []
  const values = ticks.map((tick) => tick.value)
  const minimum = Math.min(...values)
  const maximum = Math.max(...values)
  return values.map((value) => positionOf(value, minimum, maximum, left, right))
}

export const dotPosition = (
  value: number,
  ticks: Tick[],
  left: number = lineLeft,
  right: number = lineRight,
): number => {
  const values = ticks.map((tick) => tick.value)
  return positionOf(value, Math.min(...values), Math.max(...values), left, right)
}

export const spacingBetween = (ticks: Tick[]): number[] =>
  ticks.slice(1).map((tick, index) => tick.value - ticks[index].value)
