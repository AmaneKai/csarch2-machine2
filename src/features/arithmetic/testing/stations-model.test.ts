import { describe, expect, it } from 'vitest'
import { arithmetic } from '../../../entities/ieee754'
import { unwrapResult } from '../../../shared/testing/unwrap-result.testing'
import { assetRowsAt } from '../model/stations/asset-rows'
import { collapseDigits, fullTextOf } from '../model/stations/collapse-digits'
import { createStationPlayer } from '../model/stations/station-player.svelte'
import { buildStationPlan } from '../model/stations/station-plan'

const planOf = (a: string, b: string, operation: 'add' | 'mul') =>
  buildStationPlan(
    unwrapResult(
      arithmetic(
        { format: 'decimal', text: a },
        { format: 'decimal', text: b },
        operation,
        'nearest',
        'exact',
      ),
    ),
  )

describe('Test 1 - long digit runs collapse into labelled groups [Positive]', () => {
  describe.each([
    ['1.00000000000000000000001', 11],
    ['1.10000000000000000000000', 8],
    ['0.11111111111111111111111', 8],
    ['11.0000000000000000000000000000000000000000000001', 12],
    ['0000000.110011001100110011001100110011', 11],
    ['1.10001100110011001100110011001100110011', 11],
  ])('Given: %s', (text, limit) => {
    describe(`When: it is collapsed to ${limit} cells`, () => {
      it('Then: it fits and the full digits are kept', () => {
        const cells = collapseDigits(text, limit)
        expect(cells.length).toBeLessThanOrEqual(limit)
        expect(fullTextOf(cells)).toBe(text)
      })
    })
  })
  describe('Given: a short string', () => {
    describe('When: it already fits', () => {
      it('Then: nothing collapses', () => {
        expect(collapseDigits('1.011', 11).every((cell) => cell.kind !== 'group')).toBe(true)
      })
    })
  })
})

describe('Test 2 - the stations follow the sample [Positive]', () => {
  it('Given: an addition, Then: Align, Add, Normalize, Round', () => {
    expect(planOf('13.5', '1.3125', 'add').stations.map((station) => station.name)).toEqual([
      'Align',
      'Add',
      'Normalize',
      'Round',
    ])
  })
  it('Given: a multiplication, Then: Sign + exp, Multiply, Normalize, Round', () => {
    expect(planOf('13.5', '1.3125', 'mul').stations.map((station) => station.name)).toEqual([
      'Sign + exp',
      'Multiply',
      'Normalize',
      'Round',
    ])
  })
})

describe('Test 3 - the main asset rows come from the core [Positive]', () => {
  it('Given: 13.5 + 1.3125, When: the plan ends, Then: the result row equals the engine result', () => {
    const plan = planOf('13.5', '1.3125', 'add')
    const last = plan.stations.length - 1
    const rows = assetRowsAt(plan, {
      stationIndex: last,
      moveIndex: plan.stations[last].moves.length - 1,
    })
    const bits = plan.result.bits
    const exponentField = Math.floor(bits / 2 ** 23) % 256
    expect(rows[2].exponent).toBe(exponentField - 127)
    expect(rows[2].sign).toBe('+')
    expect(rows[2].significand?.replace('.', '').slice(1)).toBe(
      (bits % 2 ** 23).toString(2).padStart(23, '0'),
    )
  })
  it('Given: the start, When: nothing ran, Then: the result row is empty and B is unshifted', () => {
    const plan = planOf('13.5', '1.3125', 'add')
    const rows = assetRowsAt(plan, { stationIndex: 0, moveIndex: 0 })
    expect(rows[2]).toEqual({ label: 'result', sign: null, exponent: null, significand: null })
    expect(rows[1].exponent).toBe(plan.result.operands[1].decoded.unbiasedExponent)
  })
  it('Given: a multiplication, When: Sign + exp is done, Then: the sign and exponent show before the digits', () => {
    const plan = planOf('-3', '5', 'mul')
    const rows = assetRowsAt(plan, { stationIndex: 0, moveIndex: 2 })
    expect(rows[2].sign).toBe('−')
    expect(rows[2].exponent).toBe(1 + 2)
    expect(rows[2].significand).toBeNull()
  })
})

describe('Test 4 - the player plays one move per Next [Positive]', () => {
  it('Given: stations of 3 and 2 moves, When: Next is pressed, Then: it plays one move then enters the next station', () => {
    const player = createStationPlayer([3, 2])
    player.next()
    expect(player.cursor).toEqual({ stationIndex: 0, moveIndex: 1 })
    expect(player.draw).toBe('animate')
    player.next()
    player.next()
    expect(player.cursor).toEqual({ stationIndex: 1, moveIndex: 0 })
  })
  it('Given: a later position, When: Back, Jump or Replay is used, Then: the finished move is drawn directly', () => {
    const player = createStationPlayer([3, 2])
    player.next()
    player.next()
    player.back()
    expect(player.draw).toBe('final')
    player.jump(1)
    expect(player.cursor).toEqual({ stationIndex: 1, moveIndex: 0 })
    expect(player.draw).toBe('final')
    player.replay()
    expect(player.draw).toBe('final')
  })
})
