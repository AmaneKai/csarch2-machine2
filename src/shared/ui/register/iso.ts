// Isometric geometry for the register: grid slots, projection to screen points, slab outline and edges.
export type Field = 'sign' | 'exp' | 'frac'
export type Point = { x: number; y: number }
export type SlotCoord = { i: number; j: number }
export type SideEdge = { from: Point; to: Point; side: 'left' | 'right' }
export type RowSpan = { j: number; i0: number; i1: number }
export type RegisterGroup = {
  field: Field
  label: string
  bits: number[]
  corners: Point[]
  outline: Point[]
  sideEdges: SideEdge[]
}

export const bitCount = 32
export const originX = 130
export const originY = 44
export const slotStepX = 18
export const slotStepY = 9
export const slabPadding = 0.6
export const slabThickness = 7

const exponentRow = 1.7
const fractionFirstRow = 3.4
const fractionRowLength = 8

export const fieldColors: Record<Field, string> = {
  sign: 'var(--color-sign-fill)',
  exp: 'var(--color-exp-fill)',
  frac: 'var(--color-frac-fill)',
}

export const fieldOutlines: Record<Field, string | undefined> = {
  sign: undefined,
  exp: '4 2',
  frac: '1.5 2',
}

export const faceFill = (field: Field, blackPercent: number): string => {
  if (!Number.isFinite(blackPercent) || blackPercent < 0 || blackPercent > 100)
    throw new RangeError('Black percent must be from 0 to 100.')
  return `color-mix(in srgb, ${fieldColors[field]}, black ${blackPercent}%)`
}

export const assertBitIndex = (bit: number): void => {
  if (!Number.isInteger(bit) || bit < 0 || bit >= bitCount) {
    throw new RangeError(`Bit index must be an integer from 0 to ${bitCount - 1}, got ${bit}.`)
  }
}

export const assertBitString = (bits: string): void => {
  if (!/^[01]{32}$/.test(bits)) throw new Error('A register needs a string of exactly 32 bits.')
}

export const fieldOf = (bit: number): Field => {
  assertBitIndex(bit)
  if (bit === 0) return 'sign'
  if (bit <= 8) return 'exp'
  return 'frac'
}

// Grid position of a bit slot, counted from the sign bit.
export const slotCoord = (bit: number): SlotCoord => {
  assertBitIndex(bit)
  if (bit === 0) return { i: 0, j: 0 }
  if (bit <= 8) return { i: bit - 1, j: exponentRow }
  const fractionIndex = bit - 9
  return {
    i: fractionIndex % fractionRowLength,
    j: fractionFirstRow + Math.floor(fractionIndex / fractionRowLength),
  }
}

// Projects an isometric grid position to a screen point.
export const project = (i: number, j: number): Point => ({
  x: originX + (i - j) * slotStepX,
  y: originY + (i + j) * slotStepY,
})

export const drawOrder = (): number[] => {
  const slots = Array.from({ length: bitCount }, (_, bit) => ({ bit, ...slotCoord(bit) }))
  slots.sort((a, b) => a.i + a.j - (b.i + b.j) || a.j - b.j || a.bit - b.bit)
  return slots.map((slot) => slot.bit)
}

export const slabCorners = (i0: number, i1: number, j0: number, j1: number): Point[] => [
  project(i0 - slabPadding, j0 - slabPadding),
  project(i1 + slabPadding, j0 - slabPadding),
  project(i1 + slabPadding, j1 + slabPadding),
  project(i0 - slabPadding, j1 + slabPadding),
]

export const slabOutlineGrid = (spans: RowSpan[]): SlotCoord[] => {
  if (spans.length === 0) throw new Error('A slab needs at least one row.')
  const first = spans[0]
  const last = spans[spans.length - 1]
  const left = Math.min(...spans.map((span) => span.i0)) - slabPadding
  const points: SlotCoord[] = [
    { i: left, j: first.j - slabPadding },
    { i: first.i1 + slabPadding, j: first.j - slabPadding },
  ]
  for (let index = 1; index < spans.length; index += 1) {
    const previous = spans[index - 1]
    const current = spans[index]
    if (current.i1 === previous.i1) continue
    const step = (previous.j + current.j) / 2
    points.push({ i: previous.i1 + slabPadding, j: step }, { i: current.i1 + slabPadding, j: step })
  }
  points.push(
    { i: last.i1 + slabPadding, j: last.j + slabPadding },
    { i: left, j: last.j + slabPadding },
  )
  return points
}

export const slabSideEdges = (outline: SlotCoord[]): SideEdge[] =>
  outline.flatMap((from, index): SideEdge[] => {
    const to = outline[(index + 1) % outline.length]
    const projectedFrom = project(from.i, from.j)
    const projectedTo = project(to.i, to.j)
    if (to.j > from.j) return [{ from: projectedFrom, to: projectedTo, side: 'right' as const }]
    if (to.i < from.i) return [{ from: projectedFrom, to: projectedTo, side: 'left' as const }]
    return []
  })

const rowSpansOf = (coords: SlotCoord[]): RowSpan[] => {
  const rows = [...new Set(coords.map((coord) => coord.j))].sort((first, second) => first - second)
  return rows.map((j) => {
    const columns = coords.filter((coord) => coord.j === j).map((coord) => coord.i)
    return { j, i0: Math.min(...columns), i1: Math.max(...columns) }
  })
}

const groupDefinitions: { field: Field; label: string; first: number; last: number }[] = [
  { field: 'sign', label: 'sign · 1 bit', first: 0, last: 0 },
  { field: 'exp', label: 'exponent · 8 bits', first: 1, last: 8 },
  { field: 'frac', label: 'fraction · 23 bits', first: 9, last: 31 },
]

const buildGroup = (definition: (typeof groupDefinitions)[number]): RegisterGroup => {
  const bits = Array.from(
    { length: definition.last - definition.first + 1 },
    (_, offset) => definition.first + offset,
  )
  const coords = bits.map(slotCoord)
  const rows = coords.map((coord) => coord.j)
  const columns = coords.map((coord) => coord.i)
  const outlineGrid = slabOutlineGrid(rowSpansOf(coords))
  return {
    field: definition.field,
    label: definition.label,
    bits,
    corners: slabCorners(
      Math.min(...columns),
      Math.max(...columns),
      Math.min(...rows),
      Math.max(...rows),
    ),
    outline: outlineGrid.map((point) => project(point.i, point.j)),
    sideEdges: slabSideEdges(outlineGrid),
  }
}

export const registerGroups: RegisterGroup[] = groupDefinitions.map(buildGroup)

export type ViewBox = { x: number; y: number; width: number; height: number }

const viewBoxMargin = 6
const dropRoom = 36

export const registerViewBox = (): ViewBox => {
  const points = registerGroups.flatMap((group) => group.outline)
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const left = Math.min(...xs) - viewBoxMargin
  const right = Math.max(...xs) + viewBoxMargin
  const top = Math.min(...ys) - dropRoom
  const bottom = Math.max(...ys) + slabThickness + viewBoxMargin
  return { x: left, y: top, width: right - left, height: bottom - top }
}

const maximumPatternValue = 2 ** bitCount - 1

export const hexToBits = (value: number): string => {
  if (!Number.isInteger(value) || value < 0 || value > maximumPatternValue) {
    throw new RangeError('A 32-bit pattern must be an integer from 0 to 0xFFFFFFFF.')
  }
  return value.toString(2).padStart(bitCount, '0')
}

export const groupBitsByField = (bits: string): string => {
  assertBitString(bits)
  return `${bits.slice(0, 1)} ${bits.slice(1, 9)} ${bits.slice(9)}`
}

export const formatHex = (value: number): string =>
  `0x${value.toString(16).toUpperCase().padStart(8, '0')}`
