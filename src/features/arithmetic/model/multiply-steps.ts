// Builds each step of the multiplication lesson: sign, add exponents, multiply significands, normalize.
import { toBinaryField } from '../../../entities/ieee754'
import {
  type Board,
  createLog,
  draftFrom,
  gapRow,
  type Move,
  type NamedChips,
  row,
  type StepDraft,
  type WorkItem,
} from '../../../shared/lib/lesson'
import { superscript } from '../../../shared/lib/text'
import { fillAdd } from './add-copy'
import { addChipList, addChips } from './add-steps'
import { productWidth } from './arithmetic-values'
import {
  multiplyOperandsBoard,
  normalizeProductBoard,
  partialsBoard,
  productBoard,
  shownPartialRows,
} from './multiply-board'
import type { MultiplyContext } from './multiply-context'
import { multiplyCopy } from './multiply-copy'

const maximumNormalizeMoves = 6
const shownFractionDigits = 30
const bias = 127

const chipsOf = (
  context: MultiplyContext,
  changes: Parameters<typeof addChips>[1] = {},
): NamedChips => addChips(context, changes)

const newLog = (_context: MultiplyContext, chips: NamedChips) => createLog(0, chips, addChipList)

const fill = (context: MultiplyContext) => (template: string) =>
  fillAdd(template, {
    low: '',
    high: '',
    shift: 0,
    mode: context.mode,
    e: context.finalExponent,
    biased: context.biased,
    noun: 'product',
  })

const draftOf = (
  name: string,
  copy: { title: string; paragraphs: readonly [string, string]; why: string },
  context: MultiplyContext,
  moves: Move[],
): StepDraft => draftFrom(name, copy, fill(context), moves)

const attach = (moves: Move[], boards: Board[]): void => {
  moves.forEach((move, index) => {
    move.board = boards[Math.min(index, boards.length - 1)]
  })
}

export const buildMultiplySignStep = (context: MultiplyContext): StepDraft => {
  const [a, b] = context.operands
  const signA = a.negative ? 1 : 0
  const signB = b.negative ? 1 : 0
  const result = context.trace.negative ? 1 : 0
  const log = newLog(context, chipsOf(context))
  log.add(`The sign bits are ${signA} and ${signB}. XOR gives ${result}.`, [
    row(`A sign = ${signA}`),
    row(`B sign = ${signB}`),
    row(`${signA} XOR ${signB} = ${result}`, { result: true }),
    row(`same signs give plus: ${signA === signB ? 'yes' : 'no'}`, { muted: true }),
  ])
  attach(log.moves, [multiplyOperandsBoard(context, true)])
  return draftOf('Sign', multiplyCopy.sign, context, log.moves)
}

const storedNote = (kind: string): string =>
  kind === 'subnormal' ? ' (counts as 1, because the true exponent is −126)' : ''

export const buildExponentsStep = (context: MultiplyContext): StepDraft => {
  const [a, b] = context.result.operands
  const [magnitudeA, magnitudeB] = context.operands
  const storedA = magnitudeA.exponent + bias
  const storedB = magnitudeB.exponent + bias
  const log = newLog(context, chipsOf(context))
  log.add(
    `Add the two stored exponents: ${storedA} + ${storedB} = ${context.storedSum}.`,
    [
      row(`A: stored exponent = ${storedA}${storedNote(a.kind)}`),
      row(`B: stored exponent = ${storedB}${storedNote(b.kind)}`),
      row(`${storedA} + ${storedB} = ${context.storedSum}`),
    ],
    { chips: chipsOf(context, { exponent: String(context.storedSum) }) },
  )
  log.add(
    `Subtract the bias once: ${context.storedSum} − ${bias} = ${context.biasedBefore}.`,
    [
      row('each stored exponent already holds the bias 127, so the sum holds it twice', {
        muted: true,
      }),
      row(`${context.storedSum} − ${bias} = ${context.biasedBefore}`, { result: true }),
    ],
    { chips: chipsOf(context, { exponent: String(context.biasedBefore) }) },
  )
  attach(log.moves, [multiplyOperandsBoard(context, true)])
  return draftOf('Exponents', multiplyCopy.exponents, context, log.moves)
}

const skippedText = (from: number, to: number): string => {
  if (to < from) return ''
  const bits = from === to ? `Bit ${from} is 0` : `Bits ${from} to ${to} are 0`
  return `${bits}, so skip ${from === to ? 'it' : 'them'}. `
}

export const buildMultiplyStep = (context: MultiplyContext): StepDraft => {
  const { trace } = context
  const log = newLog(context, chipsOf(context, { exponent: String(context.biasedBefore) }))
  const aBits = toBinaryField(context.operands[0].significand, 24)
  const bBits = toBinaryField(context.operands[1].significand, 24)
  const boards: Board[] = [multiplyOperandsBoard(context, true)]
  log.add('Set up the two numbers. The bottom number is the multiplier.', [
    row(`top    = ${aBits}`),
    row(`bottom = ${bBits}`),
    row(`${trace.addedRows.length} of the 24 bottom bits are 1`, { muted: true }),
  ])
  let previousPosition = -1
  const shown = trace.addedRows.slice(0, shownPartialRows)
  shown.forEach((partial, index) => {
    const skipped = skippedText(previousPosition + 1, partial.position - 1)
    previousPosition = partial.position
    const text = toBinaryField(partial.row, productWidth)
    log.add(
      `${skipped}Bit ${partial.position} is 1. Copy the top number shifted left ${partial.position}.`,
      [row(`row ${index + 1}: ${text}`)],
    )
    boards.push(partialsBoard(context, index + 1))
  })
  const more = trace.addedRows.length - shown.length
  const productBits = toBinaryField(trace.product, productWidth)
  const closing: WorkItem[] = []
  if (more > 0) closing.push(gapRow(more, 'rows'))
  closing.push(row(`product = ${productBits}`, { result: true }))
  const caption =
    more > 0
      ? `${more} more rows follow the same pattern. Add all the rows. The product has 48 bits.`
      : 'Add the rows. The product has 48 bits.'
  log.add(caption, closing)
  boards.push(productBoard(context, productWidth))
  attach(log.moves, boards)
  return draftOf('Multiply', multiplyCopy.multiply, context, log.moves)
}

const pointText = (bits: string, point: number): string => {
  const whole = bits.slice(0, point + 1).replace(/^0+/, '') || '0'
  const rest = bits.slice(point + 1)
  const fraction =
    rest.length > shownFractionDigits ? `${rest.slice(0, shownFractionDigits)}…` : rest
  return fraction === '' ? whole : `${whole}.${fraction}`
}

const normalizeShifts = (places: number): (number | 'jump')[] => {
  const singles = Array.from({ length: places }, (_, index) => index + 1)
  if (places <= maximumNormalizeMoves) return singles
  return [1, 2, 3, 'jump', places]
}

export const buildMultiplyNormalizeStep = (context: MultiplyContext): StepDraft => {
  const { trace } = context
  const log = newLog(context, chipsOf(context, { exponent: String(context.biasedBefore) }))
  const bits = toBinaryField(trace.product, productWidth)
  const sign = trace.direction === 'right' ? -1 : 1
  const exponentAt = (done: number): number =>
    context.operands[0].exponent + context.operands[1].exponent - sign * done
  const storedAt = (done: number): number => exponentAt(done) + bias
  const chipsAt = (done: number) => chipsOf(context, { exponent: String(storedAt(done)) })
  const rowAt = (done: number, isFinal: boolean) =>
    row(`${pointText(bits, 1 + sign * done)} × 2${superscript(exponentAt(done))}`, {
      result: isFinal,
    })
  const boards: Board[] = []
  if (trace.direction === 'none') {
    log.add('No shift.', [rowAt(0, true)])
    boards.push(normalizeProductBoard(context, 0))
    attach(log.moves, boards)
    return draftOf('Normalize', multiplyCopy.normalize, context, log.moves)
  }
  if (trace.direction === 'right') {
    log.add('The product is 2 or more. It has two digits before the point.', [rowAt(0, false)])
    boards.push(normalizeProductBoard(context, 0))
    log.add('Shift right 1. The exponent goes up by 1.', [rowAt(1, true)], { chips: chipsAt(1) })
    boards.push(normalizeProductBoard(context, 1))
    attach(log.moves, boards)
    return draftOf('Normalize', multiplyCopy.normalize, context, log.moves)
  }
  for (const step of normalizeShifts(trace.places)) {
    if (step === 'jump') {
      const skipped = trace.places - 4
      log.add(`Slide the point ${skipped} more places at once.`, [gapRow(skipped, 'places')], {
        chips: chipsAt(trace.places - 1),
      })
      boards.push(normalizeProductBoard(context, trace.places - 1))
      continue
    }
    const isFinal = step === trace.places
    const caption =
      step === 1
        ? 'The product has leading zeros. Shift left one place. The exponent drops by 1.'
        : `Shift left one more place. The exponent is now ${exponentAt(step)}.`
    log.add(caption, [rowAt(step, isFinal)], { chips: chipsAt(step) })
    boards.push(normalizeProductBoard(context, step))
  }
  attach(log.moves, boards)
  return draftOf('Normalize', multiplyCopy.normalize, context, log.moves)
}
