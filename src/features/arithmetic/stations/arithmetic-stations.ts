import {
  applyCube,
  box,
  type Cube,
  create,
  flip,
  intro,
  iso,
  later,
  makeCube,
  note,
  palette,
  type Point,
  pill,
  showCube,
  sideLabel,
  slabRow,
  stopAnimations,
  topLabel,
  tweenCube,
} from '../../../shared/ui/scene-kit'
import { type AssetRow, assetRowsAt, type Cursor } from '../model/stations/asset-rows'
import { collapseDigits, type DigitCell } from '../model/stations/collapse-digits'
import type { Station, StationPlan } from '../model/stations/station-plan'

/**
 * The arithmetic stage, built like the sample lesson: three rows (A, B, result) of isometric cubes,
 * and one machine at a time above them. Every number is read from the engine's step data through
 * `assetRowsAt`, so a finished move always shows exactly what the engine computed. Long
 * significands are shown with groups of repeated digits collapsed into one labelled cube.
 */
const originX = 170
const originY = 212
const rowOffsets = [0, 2.4, 4.8]
const maximumSignificandCells = 11
const rowNames = ['A', 'B', 'result'] as const

const cellAt = (row: number, column: number): Point =>
  iso(originX, originY, column, rowOffsets[row])

type RowCubes = { sign: Cube | null; exponent: Cube | null; cells: Cube[]; cellInfo: DigitCell[] }
type View = { x: number; y: number; width: number; height: number }

const stationValue = (
  station: Station | undefined,
  key: string,
): string | number | boolean | undefined =>
  station?.steps.find((step) => key in step.values)?.values[key]

export type ArithmeticStations = {
  flat: { station: number; move: number }[]
  first: number[]
  go: (position: number, previous: number, forcePlay?: boolean) => void
  refit: () => void
  readonly views: { base: View; wide: View }
  stop: () => void
}

export const createArithmeticStations = (
  svg: SVGSVGElement,
  plan: StationPlan,
  onViewChange: () => void = () => {},
): ArithmeticStations => {
  let layers: { stage: SVGGElement; fixed: SVGGElement; cubes: SVGGElement }
  let rowCubes: RowCubes[] = []
  let machine: SVGGElement
  let measuring = false
  let views: { base: View; wide: View } = {
    base: { x: 0, y: 0, width: 380, height: 372 },
    wide: { x: 0, y: 0, width: 380, height: 372 },
  }

  const flat: { station: number; move: number }[] = []
  const first: number[] = []
  plan.stations.forEach((station, stationIndex) => {
    first.push(flat.length)
    station.moves.forEach((_caption, move) => {
      flat.push({ station: stationIndex, move })
    })
  })
  const cursorOf = (position: number): Cursor => ({
    stationIndex: flat[position].station,
    moveIndex: flat[position].move,
  })
  const stationAt = (position: number): Station => plan.stations[flat[position].station]
  const rowsAtPosition = (position: number) => assetRowsAt(plan, cursorOf(position))

  const reset = (): void => {
    svg.innerHTML = ''
    layers = {
      stage: create('g', {}, svg) as SVGGElement,
      fixed: create('g', {}, svg) as SVGGElement,
      cubes: create('g', {}, svg) as SVGGElement,
    }
    machine = create('g', { 'data-machine': '' }, layers.stage) as SVGGElement
  }

  const drawRow = (rowIndex: number, row: AssetRow): RowCubes => {
    const result: RowCubes = { sign: null, exponent: null, cells: [], cellInfo: [] }
    const cellInfo = row.significand ? collapseDigits(row.significand, maximumSignificandCells) : []
    const columns = 2 + cellInfo.length
    const origin = cellAt(rowIndex, 0)
    slabRow(layers.fixed, origin.x, origin.y, 0, columns - 1, 0.5)
    create(
      'text',
      {
        x: origin.x - 30,
        y: origin.y + 2,
        'font-size': 12,
        'font-weight': 700,
        'text-anchor': 'end',
        fill: palette.ink,
        'font-family': 'var(--font-mono)',
      },
      layers.fixed,
      rowNames[rowIndex],
    )
    if (row.sign) {
      result.sign = showCube(
        makeCube(layers.cubes, cellAt(rowIndex, 0), palette.sign, row.sign, palette.ink),
      )
    }
    if (row.exponent !== null) {
      const exponent = makeCube(
        layers.cubes,
        cellAt(rowIndex, 1),
        palette.exp,
        String(row.exponent),
        palette.ink,
      )
      exponent.t.setAttribute('font-size', row.exponent < -99 ? '9' : '11')
      result.exponent = showCube(exponent)
    }
    const pointAt = cellInfo.findIndex((cell) => cell.kind === 'point')
    cellInfo.forEach((cell, index) => {
      const spot = cellAt(rowIndex, 2 + index)
      let cube: Cube
      if (cell.kind === 'point') {
        cube = makeCube(layers.cubes, spot, palette.highlight, '.', palette.ink)
        cube.t.setAttribute('font-size', '16')
      } else if (cell.kind === 'group') {
        cube = makeCube(
          layers.cubes,
          spot,
          palette.frac,
          cell.mixed ? `…${cell.count}` : `${cell.digit}×${cell.count}`,
          palette.mute,
          true,
        )
        cube.t.setAttribute('font-size', '9')
      } else {
        const lead = index === 0 && cell.digit === '1'
        const color = lead ? palette.navy : index < pointAt ? palette.neutral : palette.frac
        cube = makeCube(
          layers.cubes,
          spot,
          color,
          cell.digit,
          lead ? palette.navyText : palette.ink,
        )
      }
      result.cells.push(showCube(cube))
      result.cellInfo.push(cell)
    })
    return result
  }

  // ---- machines: one per station, drawn from the engine's step values ----
  const label = (
    parent: Element,
    x: number,
    y: number,
    text: string,
    tone: 'plain' | 'bad' = 'plain',
  ) => {
    const made = pill(parent, x, y, Math.max(70, text.length * 7.4 + 22), text)
    if (tone === 'bad') {
      const rect = made.g.querySelector('rect')
      rect?.setAttribute('fill', 'var(--color-danger-fill)')
      rect?.setAttribute('stroke', 'var(--color-danger-ink)')
    }
    return made
  }

  const exponentPillar = (parent: Element, x: number, exponent: number, name: string): void => {
    const height = Math.min(18 + Math.max(0, exponent + 4) * 4, 70)
    box(parent, x, 128, 0.7, 0.7, height, palette.exp)
    label(parent, x, 128 - height - 22, `${name}: ${exponent}`)
  }

  const drawMachine = (position: number): void => {
    const station = stationAt(position)
    const move = flat[position].move
    const last = move === station.moves.length - 1
    const group = machine
    if (last && station.id !== 'special') group.setAttribute('opacity', '0.35')
    const value = (key: string) => stationValue(station, key)
    switch (station.id) {
      case 'align': {
        const shift = Number(value('shiftAmount'))
        exponentPillar(group, 100, Number(value('aUnbiasedExponent')), 'A')
        exponentPillar(group, 260, Number(value('bUnbiasedExponent')), 'B')
        note(group, 180, 22, 'exponent compare')
        if (move >= 1) {
          const cube = showCube(
            makeCube(group, { x: 180, y: 116 }, palette.highlight, `d=${shift}`, palette.ink),
          )
          cube.t.setAttribute('font-size', '10')
          label(
            group,
            180,
            150,
            shift === 0
              ? 'equal: nothing moves'
              : `${String(value('shiftedOperand'))} shifts right ${shift}`,
          )
        }
        break
      }
      case 'add': {
        const subtracting = station.steps[0]?.title.startsWith('Subtract')
        box(group, 180, 120, 1.5, 1, 30, palette.navy)
        sideLabel(group, 180, 120, 1, 30, subtracting ? 'subtract' : 'add', palette.navyText, 11)
        topLabel(group, 180, 90, subtracting ? '−' : '+', palette.navyText, 16)
        note(group, 180, 22, 'column adder')
        if (move >= 1) {
          const carries = String(value('carries'))
            .split('')
            .filter((digit) => digit === '1').length
          label(
            group,
            180,
            52,
            `${carries} ${subtracting ? (carries === 1 ? 'borrow' : 'borrows') : carries === 1 ? 'carry' : 'carries'}`,
          )
        }
        if (move >= 2 && value('carryOut') === true)
          label(group, 180, 164, 'carry out: one more digit')
        break
      }
      case 'sign-exponent': {
        const [operandA, operandB] = plan.result.operands
        box(group, 100, 122, 1.2, 1, 26, palette.navy)
        sideLabel(group, 100, 122, 1, 26, 'XOR', palette.navyText, 12)
        box(group, 260, 122, 1.4, 1, 26, palette.exp)
        sideLabel(group, 260, 122, 1, 26, '+ −', palette.ink, 12)
        note(group, 100, 22, 'sign gate')
        note(group, 260, 22, 'exponent adder')
        label(
          group,
          100,
          48,
          `${operandA.decoded.sign} XOR ${operandB.decoded.sign} = ${String(value('resultSign'))}`,
        )
        if (move >= 1) {
          label(
            group,
            260,
            48,
            `${String(value('aUnbiasedExponent'))} + ${String(value('bUnbiasedExponent'))} = ${String(value('unbiasedExponentSum'))}`,
          )
        }
        break
      }
      case 'multiply': {
        const copies = (station.steps[0]?.table?.rows ?? []).filter((row) => row[1] === '1')
        note(group, 180, 22, 'partial products')
        label(group, 180, 46, `${String(value('partialProductCount'))} partial products`)
        if (move >= 1) {
          copies.slice(0, 4).forEach((row, index) => {
            const origin = iso(110 - index * 18, 78 + index * 9, 0, 0)
            slabRow(group, origin.x, origin.y, 0, 8, 0.4)
            note(group, origin.x - 24, origin.y + 2, `shift ${row[0]}`, 'end')
          })
          if (copies.length > 4) label(group, 290, 150, `… ${copies.length - 4} more rows`)
        }
        if (move >= 2) label(group, 290, 124, `product: ${String(value('productWidth'))} digits`)
        break
      }
      case 'normalize': {
        const shift = Number(value('normalizeShift'))
        const direction = String(value('shiftDirection'))
        box(group, 180, 120, 1.5, 1, 30, palette.navy)
        sideLabel(group, 180, 120, 1, 30, 'normal?', palette.navyText, 11)
        note(group, 180, 22, 'normalizer')
        label(
          group,
          180,
          52,
          direction === 'none' ? 'already normalized' : `shift ${direction} ${Math.abs(shift)}`,
        )
        if (move >= 1) {
          label(
            group,
            180,
            164,
            `exponent ${String(value('exponentBefore'))} → ${String(value('exponentAfter'))}`,
          )
        }
        break
      }
      case 'round': {
        const outcome = station.steps[0]?.id
        const dropped = String(value('droppedBits') ?? '')
        const fraction = dropped
          .split('')
          .reduce((sum, bit, index) => sum + (bit === '1' ? 2 ** -(index + 1) : 0), 0)
        note(group, 180, 22, 'rounder')
        if (outcome === 'overflow' || outcome === 'underflow') {
          label(
            group,
            180,
            80,
            outcome === 'overflow' ? 'too big for binary32' : 'too small: rounds to zero',
            'bad',
          )
          break
        }
        label(group, 110, 48, 'keep 24 digits')
        label(group, 250, 48, `dropped 0.${dropped.slice(0, 6)}${dropped.length > 6 ? '…' : ''}`)
        const origin = { x: 105, y: 104 }
        slabRow(group, origin.x, origin.y, 0, 6, 0.5)
        if (move >= 1) {
          const bar = create('g', {}, group)
          const length = Math.max(0.2, fraction * 7)
          const corners = [
            iso(origin.x, origin.y, -0.5, -0.45),
            iso(origin.x, origin.y, -0.5 + length, -0.45),
            iso(origin.x, origin.y, -0.5 + length, 0.45),
            iso(origin.x, origin.y, -0.5, 0.45),
          ]
          create(
            'polygon',
            {
              points: corners.map((point) => `${point.x},${point.y - 10}`).join(' '),
              fill: fraction < 0.5 ? palette.navy : palette.highlight,
              stroke: palette.ink,
              'stroke-width': 1.4,
            },
            bar,
          )
          const half = iso(origin.x, origin.y, 3, 0)
          create(
            'line',
            {
              x1: half.x,
              y1: half.y - 26,
              x2: half.x,
              y2: half.y + 6,
              stroke: palette.ink,
              'stroke-width': 2,
            },
            bar,
          )
          note(bar, half.x + 6, half.y - 24, 'half a step', 'start')
          label(
            group,
            270,
            124,
            value('tie') === true
              ? 'tie: pick the even one'
              : value('increment') === true
                ? 'round up'
                : 'round down',
          )
        }
        if (move >= 2 && value('carriedOut') === true) {
          label(group, 180, 164, '1000…0: point moves, exponent + 1')
        }
        break
      }
      default: {
        const step = station.steps[0]
        label(group, 180, 70, step?.title ?? 'Special case')
        ;(step?.lines ?? []).slice(0, 2).forEach((line, index) => {
          label(group, 180, 100 + index * 26, line)
        })
      }
    }
  }

  const draw = (position: number): void => {
    reset()
    rowCubes = rowsAtPosition(position).map((row, index) => drawRow(index, row))
    drawMachine(position)
  }

  const writeView = (view: View): void => {
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`)
    onViewChange()
  }

  const snap = (position: number): void => {
    draw(position)
    if (!measuring) writeView(views.base)
  }

  /** Cells that differ between two states turn over, new cells drop in, and the machine appears. */
  const animateChange = (position: number): void => {
    const before = rowCubes
    draw(position)
    rowCubes.forEach((row, rowIndex) => {
      const old = before[rowIndex]
      const oldTexts = old ? old.cells.map((cube) => cube.t.textContent ?? '') : []
      row.cells.forEach((cube, index) => {
        const text = cube.t.textContent ?? ''
        if (oldTexts[index] === undefined) {
          cube.op = 0
          cube.y -= 22
          applyCube(cube)
          tweenCube(cube, { x: cube.x, y: cube.y + 22, op: 1 }, 450, index * 50, 'easeOutCubic')
        } else if (oldTexts[index] !== text) {
          cube.t.textContent = oldTexts[index]
          flip(cube, text, index * 60)
        }
      })
      if (row.exponent) {
        if (old?.exponent) {
          const target = row.exponent.t.textContent ?? ''
          if (old.exponent.t.textContent !== target) {
            row.exponent.t.textContent = old.exponent.t.textContent
            flip(row.exponent, target, 0)
          }
        } else {
          row.exponent.op = 0
          row.exponent.y -= 22
          applyCube(row.exponent)
          tweenCube(
            row.exponent,
            { x: row.exponent.x, y: row.exponent.y + 22, op: 1 },
            450,
            0,
            'easeOutCubic',
          )
        }
      }
      if (row.sign && !old?.sign) {
        row.sign.op = 0
        row.sign.y -= 22
        applyCube(row.sign)
        tweenCube(row.sign, { x: row.sign.x, y: row.sign.y + 22, op: 1 }, 450, 0, 'easeOutCubic')
      }
    })
    intro(machine, 500, 0)
  }

  /** Fits the viewBox to everything any position draws, so no move is ever clipped. */
  const fit = (margin: number): void => {
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    svg.removeAttribute('viewBox')
    measuring = true
    for (let position = 0; position < flat.length; position += 1) {
      snap(position)
      const bounds = svg.getBBox()
      minX = Math.min(minX, bounds.x)
      minY = Math.min(minY, bounds.y)
      maxX = Math.max(maxX, bounds.x + bounds.width)
      maxY = Math.max(maxY, bounds.y + bounds.height)
    }
    measuring = false
    const view = {
      x: minX - margin,
      y: minY - margin,
      width: maxX - minX + margin * 2,
      height: maxY - minY + margin * 2,
    }
    views = { base: view, wide: view }
    writeView(view)
  }
  fit(8)

  const go = (position: number, previous: number, forcePlay = false): void => {
    stopAnimations()
    if ((previous === position - 1 && previous >= 0) || forcePlay) {
      if (previous >= 0) snap(previous)
      else {
        reset()
        rowCubes = []
      }
      animateChange(position)
      later(() => snap(position), 1300)
    } else snap(position)
  }

  return {
    flat,
    first,
    go,
    refit: () => fit(8),
    get views() {
      return views
    },
    stop: stopAnimations,
  }
}
