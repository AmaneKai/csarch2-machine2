import type { ArithmeticResult, Step } from '../../../../entities/ieee754'

export type StationId =
  | 'align'
  | 'add'
  | 'sign-exponent'
  | 'multiply'
  | 'normalize'
  | 'round'
  | 'special'
export type Operation = 'add' | 'mul'

export type Station = {
  id: StationId
  name: string
  /** One caption per move. Next plays exactly one move. */
  moves: string[]
  /** The core steps behind this station. The calculation list prints them in full. */
  steps: Step[]
}

export type StationPlan = {
  operation: Operation
  result: ArithmeticResult
  stations: Station[]
}

const roundingIds = new Set(['round', 'overflow', 'underflow', 'subnormal-result'])

const byIds = (steps: Step[], ids: string[]): Step[] =>
  steps.filter((step) => ids.includes(step.id))

const movesFor = (id: StationId, steps: Step[]): string[] => {
  const shift = Number(steps[0]?.values.shiftAmount ?? 0)
  switch (id) {
    case 'align':
      return shift === 0
        ? ['Compare the exponents', 'They match: nothing moves', 'Aligned']
        : ['Compare the exponents', `Shift the smaller one right ${shift}`, 'Aligned']
    case 'add':
      return ['Set up the columns', 'Add column by column', 'Sum ready']
    case 'sign-exponent':
      return ['Find the result sign', 'Add the exponents', 'Both ready']
    case 'multiply':
      return ['Set up the multiplier', 'Add the partial products', 'Product ready']
    case 'normalize':
      return ['Find the leading 1', 'Move the point', 'Normalized']
    case 'round':
      return ['Split kept and dropped digits', 'Decide up or down', 'Rounded']
    case 'special':
      return ['Explain the case']
  }
}

const station = (id: StationId, name: string, steps: Step[]): Station => ({
  id,
  name,
  moves: movesFor(id, steps),
  steps,
})

/**
 * Groups the core's steps into stations. Special cases (zero, infinity, NaN) skip the machines and
 * get one short station, because there is no significand work to show.
 */
export const buildStationPlan = (result: ArithmeticResult): StationPlan => {
  const steps = result.steps
  const operation = result.operation
  const stations: Station[] = []
  if (operation === 'add') {
    const align = byIds(steps, ['align'])
    const add = byIds(steps, ['add'])
    if (align.length > 0) stations.push(station('align', 'Align', align))
    if (add.length > 0) stations.push(station('add', 'Add', add))
  } else {
    const head = byIds(steps, ['sign', 'exponent-add'])
    const multiply = byIds(steps, ['multiply-significands'])
    if (head.length > 0) stations.push(station('sign-exponent', 'Sign + exp', head))
    if (multiply.length > 0) stations.push(station('multiply', 'Multiply', multiply))
  }
  const normalize = byIds(steps, ['normalize'])
  const rounding = steps.filter((step) => roundingIds.has(step.id))
  if (normalize.length > 0) stations.push(station('normalize', 'Normalize', normalize))
  if (rounding.length > 0) stations.push(station('round', 'Round', rounding))
  const special = steps.filter((step) => step.id.startsWith('special'))
  if (special.length > 0 || stations.length === 0) {
    stations.push(station('special', 'Special', special))
  }
  return { operation, result, stations }
}
