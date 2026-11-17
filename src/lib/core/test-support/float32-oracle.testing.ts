import type { RoundingMode } from '../shared'

const scratchFloat = new Float32Array(1)
const scratchBits = new Uint32Array(scratchFloat.buffer)

export function hostNearestBits(value: number): number {
  scratchFloat[0] = value
  return scratchBits[0]
}

export function hostValueOfBits(bits: number): number {
  scratchBits[0] = bits
  return scratchFloat[0]
}

function isNegative(bits: number): boolean {
  return bits >= 2 ** 31
}

function isZero(bits: number): boolean {
  return bits === 0 || bits === 0x80000000
}

function nextUp(bits: number): number {
  if (isZero(bits)) return 1
  return isNegative(bits) ? bits - 1 : bits + 1
}

function nextDown(bits: number): number {
  if (isZero(bits)) return 0x80000001
  return isNegative(bits) ? bits + 1 : bits - 1
}

export function oracleBits(value: number, mode: RoundingMode): number {
  const nearest = hostNearestBits(value)
  if (mode === 'nearest') return nearest

  const nearestValue = hostValueOfBits(nearest)
  const largestAtMost = nearestValue > value ? nextDown(nearest) : nearest
  const smallestAtLeast = nearestValue < value ? nextUp(nearest) : nearest

  if (mode === 'down') return largestAtMost
  if (mode === 'up') return smallestAtLeast
  if (value > 0) return largestAtMost
  if (value < 0) return smallestAtLeast
  return nearest
}

export function exactDecimalOfDouble(value: number): string {
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, value)
  const raw = view.getBigUint64(0)
  const negative = raw >> 63n === 1n
  const exponentField = Number((raw >> 52n) & 0x7ffn)
  const fraction = raw & ((1n << 52n) - 1n)

  const significand = exponentField === 0 ? fraction : fraction | (1n << 52n)
  const exponent = (exponentField === 0 ? 1 : exponentField) - 1075
  const sign = negative ? '-' : ''
  if (exponent >= 0) return `${sign}${significand << BigInt(exponent)}`

  const places = -exponent
  const digits = (significand * 5n ** BigInt(places)).toString().padStart(places + 1, '0')
  return `${sign}${digits.slice(0, digits.length - places)}.${digits.slice(digits.length - places)}`
}

export function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const halfwayLowBits = 2 ** 28

export function randomDouble(random: () => number): number {
  const wide = random() < 0.3
  const exponent = wide ? Math.floor(random() * 2046) - 1022 : Math.floor(random() * 300) - 170
  const exponentField = Math.min(2046, Math.max(0, exponent + 1023))

  const high = Math.floor(random() * 2 ** 23)
  let low = Math.floor(random() * 2 ** 29)
  const shape = random()
  if (shape < 0.2) low = halfwayLowBits
  else if (shape < 0.3) low = 0

  const view = new DataView(new ArrayBuffer(8))
  const sign = random() < 0.5 ? 0 : 1
  view.setUint32(0, sign * 2 ** 31 + exponentField * 2 ** 20 + Math.floor(high / 8))
  view.setUint32(4, (high % 8) * 2 ** 29 + low)
  return view.getFloat64(0)
}
