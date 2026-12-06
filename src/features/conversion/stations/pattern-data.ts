// Maps the special-value and subnormal lessons onto the same stations as the decimal lesson.
import type { RoundingMode } from '../../../entities/ieee754'
import { exponentTests } from '../../../shared/lib/lesson'
import { buildSpecialLesson } from '../model/special'
import { classifyInput } from '../model/special-context'
import { type ConvertData, display } from './convert-data'
import type { PlanItem } from './convert-stations'

const shorten = (text: string, limit: number): string =>
  text.length > limit ? `${text.slice(0, limit - 1)}…` : text

/**
 * The special-value and subnormal lessons end in a fixed bit pattern, so the same stations can be
 * reused: the pattern is described with the data the decimal lesson uses. The exponent station then
 * shows "n + 127 = E" for the stored value, the fraction station shows the pattern digits, and the
 * hex station reads the finished line. Steps that only explain a case become note stations.
 */
export const buildPatternData = (
  input: string,
  mode: RoundingMode,
): { data: ConvertData; plan: PlanItem[] } | null => {
  const kind = classifyInput(input, mode)
  if (kind.kind === 'invalid' || kind.kind === 'normal') return null
  const lesson = buildSpecialLesson(input, mode)
  const bits = lesson.bits
  if (!/^[01]{32}$/.test(bits)) return null

  const stored = Number.parseInt(bits.slice(1, 9), 2)
  const frac = bits.slice(9)
  const lead = stored === 0 ? '0' : '1'
  // Long digit strings are shortened for the drawing only; the exact bits stay in `frac`.
  const trm = display([lead, '.', ...frac.replace(/0+$/, '').split('')])
  const fd = trm
    .slice(2)
    .filter((cell) => cell !== '…')
    .join('')
  const unsigned = input.trim().replace(/^[+-]/, '')
  const groups = Array.from({ length: 8 }, (_unused, index) => {
    const group = bits.slice(index * 4, index * 4 + 4)
    const parts = [8, 4, 2, 1].map((weight, position) => (group[position] === '1' ? weight : 0))
    const value = Number.parseInt(group, 2)
    return {
      b: group,
      hexd: value.toString(16).toUpperCase(),
      sum: `${parts.join(' + ')} = ${value}`,
    }
  })
  const data: ConvertData = {
    eFinal: stored - 127,
    sg: bits[0] === '1' ? 1 : 0,
    a: shorten(unsigned, 12),
    w: '',
    f: '',
    hv: [],
    wb: '',
    db: [],
    fb: '',
    cells: [],
    P0: 1,
    L: 0,
    e: stored - 127,
    swaps: 0,
    shiftCounts: [],
    shiftTotal: 0,
    dirn: -1,
    lz: 0,
    ss: [],
    sh: [],
    trm,
    fd,
    frac,
    E: stored,
    eb: bits.slice(1, 9),
    bits,
    hex: lesson.hex.replace(/^0x/i, ''),
    tests: exponentTests(stored).map((test) => ({
      pv: test.place,
      rem: test.before,
      fit: test.bit === 1,
      bit: test.bit,
    })),
    groups,
  }

  const kindOf: Record<string, PlanItem> = {
    Sign: 'sign',
    'Store exp': 'exponent',
    'Store frac': 'fraction',
    Result: 'hex',
  }
  const broken =
    kind.kind === 'overflow'
      ? 'overflow'
      : kind.kind === 'underflowToZero'
        ? 'underflow'
        : undefined
  const plan: PlanItem[] = lesson.steps.map((step) => {
    const known = kindOf[step.name]
    if (known) return known
    const lines = (step.moves.at(-1)?.items ?? [])
      .filter((item) => item.kind === 'row')
      .map((item) => shorten(item.text, 30))
      .slice(0, 2)
    const flagged =
      broken && (step.name === 'Too big' || step.name === 'Too small') ? broken : undefined
    return {
      note: shorten(step.title, 34),
      label: shorten(step.name.toLowerCase(), 9),
      lines,
      broken: flagged,
    }
  })
  return { data, plan }
}
