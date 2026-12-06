// The animated conversion stations (sign, whole part, fraction, normalize, exponent, hex) drawn as SVG.
import type { ConvertData } from './convert-data'
import {
  animate,
  applyCube,
  arc,
  box,
  type Cube,
  create,
  fadeIn,
  fadeOut,
  flip,
  intro,
  iso,
  later,
  makeCube,
  note,
  palette,
  type Point,
  pill,
  setCubeColor,
  showCube,
  signed,
  sideLabel,
  slabRow,
  sup,
  topLabel,
  stopAnimations,
  textUnits,
  tweenCube,
  withMinus,
} from './scene-kit'

export type StationMove = {
  id: string
  caption: string
  to: number
  duration: number
  stage: (group: SVGGElement) => void
  run: () => void
  /**
   * True when `run` already leaves exactly what `stage` draws. The stage then skips the redraw at
   * the end of the move, which would otherwise rebuild every cube in a single frame.
   */
  settled?: boolean
}
export type Station = {
  name: string
  tag: string
  title: string
  paragraphs: [string, string]
  why: string
  words: [string, string][]
  rows: string[]
  moves: StationMove[]
  from: number[]
}
export type StationsLesson = { steps: Station[]; flat: { k: number; m: number }[]; first: number[] }

const registerOriginX = 160
const registerOriginY = 236
// The sample packs the strip (j = -2), the sign cube (j = 0) and the exponent slab (j = 1.8) so
// tightly that their slabs touch. Each row gets its own band: rows are one cell wide plus padding,
// so a gap of at least 1.6 grid rows keeps every slab clear of the next.
const stripRow = -3.4
const exponentRow = 2.2
const fractionFirstRow = 3.9
const fractionRowStep = 1.3
const fieldColor = { sign: palette.sign, exp: palette.exp, frac: palette.frac }
const fieldOf = (index: number): 'sign' | 'exp' | 'frac' =>
  index === 0 ? 'sign' : index <= 8 ? 'exp' : 'frac'
const stripPosition = (index: number): Point =>
  iso(registerOriginX, registerOriginY, index, stripRow)
const registerPosition = (index: number): Point => {
  if (index === 0) return iso(registerOriginX, registerOriginY, 0, 0)
  if (index <= 8) return iso(registerOriginX, registerOriginY, index - 1, exponentRow)
  const offset = index - 9
  return iso(
    registerOriginX,
    registerOriginY,
    offset % 8,
    fractionFirstRow + Math.floor(offset / 8) * fractionRowStep,
  )
}

type Layers = {
  stage: SVGGElement
  fixed: SVGGElement
  cubes: SVGGElement
  ring: SVGGElement
  fly: SVGGElement
}

/**
 * Builds the six stations and a runner that draws them on one SVG. The structure follows the
 * sample lesson: a scene of layers, objects per move, `snap` to draw a finished move directly and
 * `run` to play a move. Numbers come from `data`, which the engine produced.
 */
/**
 * Which stations a lesson uses, in order. The decimal lesson uses the first six. The special-value
 * and subnormal lessons reuse the sign, exponent, fraction and hex stations and add short "note"
 * stations for the steps that explain a case (too big, too small, scale, rounding).
 */
export type PlanItem =
  | 'sign'
  | 'binary'
  | 'normalize'
  | 'exponent'
  | 'fraction'
  | 'hex'
  | { note: string; label: string; lines: string[]; broken?: string }

// Creates the stations and returns functions to play, jump to or reset each one.
export const createConvertStations = (
  svg: SVGSVGElement,
  data: ConvertData,
  onViewChange: () => void = () => {},
  plan?: PlanItem[],
) => {
  const d = data
  const trayCells = d.rounded ?? d.trm
  const shorten = (text: string, limit: number): string =>
    text.length > limit ? `${text.slice(0, limit - 1)}…` : text
  let layers: Layers
  let measuring = false
  let objects: Record<string, any> = {}
  let first: Record<string, number> = {}
  let lesson: StationsLesson

  const has = (id: string, position: number): boolean =>
    first[id] !== undefined && position >= first[id]

  /**
   * The strip only exists while it holds the number. Drawing it when it is empty left a blank slab
   * on the stage for the rest of the lesson, so it is added with the digits and removed with them.
   */
  const drawStrip = (parent: Element): SVGElement => {
    const group = create('g', { 'data-strip': '' }, parent)
    const stripOrigin = iso(registerOriginX, registerOriginY, 0, stripRow)
    // Ten cells: nine digits and the "…" cell that stands for digits that are not drawn.
    slabRow(group, stripOrigin.x, stripOrigin.y, 0, 9, 0.5)
    note(group, stripOrigin.x - 6, stripOrigin.y - 22, 'the number so far', 'end')
    return group
  }
  /**
   * One legend for the three fields, with the same marks as the register legend (solid, dashed,
   * dotted outline). It sits to the right of the register, where it covers nothing, instead of
   * labels beside every row that ran into the cubes.
   */
  const drawLegend = (parent: Element): void => {
    const originX = registerOriginX + 140
    const originY = registerOriginY + 100
    const items: [string, string | null, string][] = [
      [palette.sign, null, 'sign · 1 bit'],
      [palette.exp, '4 2', 'exponent · 8 bits'],
      [palette.frac, '1.5 2', 'fraction · 23 bits'],
    ]
    items.forEach(([fill, dash, text], index) => {
      const y = originY + index * Math.max(16, textUnits(10) * 1.2)
      const swatch = create(
        'circle',
        { cx: originX, cy: y, r: 5, fill, stroke: palette.ink, 'stroke-width': 1.6 },
        parent,
      )
      if (dash) swatch.setAttribute('stroke-dasharray', dash)
      create(
        'text',
        {
          x: originX + 10,
          y: y + 4,
          'font-size': 10,
          fill: palette.ink,
          'font-family': 'var(--font-mono)',
        },
        parent,
        text,
      )
    })
  }
  const reset = (showStrip = false, showRegister = true): void => {
    svg.innerHTML = ''
    layers = {
      stage: create('g', {}, svg) as SVGGElement,
      fixed: create('g', {}, svg) as SVGGElement,
      cubes: create('g', {}, svg) as SVGGElement,
      ring: create('g', {}, svg) as SVGGElement,
      fly: create('g', {}, svg) as SVGGElement,
    }
    if (showStrip) drawStrip(layers.fixed)
    if (showRegister) {
      const slabs = create('g', { 'data-register-slabs': '' }, layers.fixed)
      slabRow(slabs, registerOriginX, registerOriginY, 0, 0, 0.52)
      const exponentOrigin = iso(registerOriginX, registerOriginY, 0, exponentRow)
      slabRow(slabs, exponentOrigin.x, exponentOrigin.y, 0, 7, 0.52)
      ;[0, 1, 2].forEach((row) => {
        const origin = iso(
          registerOriginX,
          registerOriginY,
          0,
          fractionFirstRow + row * fractionRowStep,
        )
        slabRow(slabs, origin.x, origin.y, 0, row < 2 ? 7 : 6, 0.52)
      })
    }
    drawLegend(layers.fixed)
  }

  const ringPolygon = (point: Point, color: string, width: number): SVGElement =>
    create(
      'polygon',
      {
        points: `${point.x},${point.y - 18} ${point.x + 18},${point.y - 9} ${point.x},${point.y} ${point.x - 18},${point.y - 9}`,
        fill: 'none',
        stroke: color,
        'stroke-width': width,
        'stroke-linejoin': 'round',
      },
      layers.ring,
    )
  // The 32 bits as one line, in the colours of their fields. The hex step reads this line four bits
  // at a time, so the highlight moves along one row instead of jumping around the register.
  // The line keeps the isometric look: 32 small cubes in one row along the floor grid, one cell of
  // the register shrunk to 45%, with a little extra room between groups of four.
  const bitLine = { x: -100, y: 40, cell: 1, groupGap: 0.3 }
  const bitLinePosition = (index: number): Point =>
    iso(bitLine.x, bitLine.y, index * bitLine.cell + Math.floor(index / 4) * bitLine.groupGap, 0)
  const bitLineLabel = (g: Element): SVGElement => {
    const start = bitLinePosition(0)
    return note(g, start.x, start.y - 26, 'the 32 bits as one line', 'start')
  }

  // One group of four bits is highlighted at a time. When its hex digit has been made the
  // rings disappear and the next four are highlighted, so the eye follows the conversion.
  const clearRings = (): void => {
    layers.ring.replaceChildren()
  }
  const showGroupRings = (group: number): void => {
    clearRings()
    const scale = bitLine.cell
    for (let slot = 0; slot < 4; slot += 1) {
      const point = bitLinePosition(group * 4 + slot)
      create(
        'polygon',
        {
          points: `${point.x},${point.y - 18 * scale} ${point.x + 18 * scale},${point.y - 9 * scale} ${point.x},${point.y} ${point.x - 18 * scale},${point.y - 9 * scale}`,
          fill: 'none',
          stroke: group % 2 ? palette.ringAlternate : palette.highlightEdge,
          'stroke-width': 2.4,
          'stroke-linejoin': 'round',
        },
        layers.ring,
      )
    }
  }

  const stateAt = (position: number) => {
    const sign = has('sign.fly', position)
    const exponent = has('exp.fly', position)
    const fractionData = has('frac.copy', position)
    const fractionAll = has('frac.pad', position)
    let mode: 'none' | 'raw' | 'sh' | 'tr' = 'none'
    if (has('conv.fly', position)) mode = 'raw'
    if (has('norm.shift', position)) mode = 'sh'
    if (has('norm.trim', position) || has('norm.tile', position)) mode = 'tr'
    if (has('frac.pull', position)) mode = 'none'
    const rounded = d.rounded !== undefined && has('note.3.done', position)
    return {
      rounded,
      line: has('hex.group', position),
      sign,
      exponent,
      fractionData,
      fractionAll,
      mode,
      tile: has('norm.tile', position) && !has('exp.in', position),
    }
  }

  const buildRegister = (state: ReturnType<typeof stateAt>): void => {
    objects.regCubes = []
    for (let index = 0; index < 32; index += 1) {
      const visible =
        index === 0
          ? state.sign
          : index <= 8
            ? state.exponent
            : state.fractionAll || (state.fractionData && index - 9 < d.fd.length)
      if (!visible) continue
      // In the hex step the register has turned into one line of smaller cubes.
      const cube = makeCube(
        layers.cubes,
        state.line ? bitLinePosition(index) : registerPosition(index),
        fieldColor[fieldOf(index)],
        d.bits.charAt(index),
        palette.ink,
      )
      objects.regCubes[index] = showCube(cube)
    }
  }
  const buildStrip = (state: ReturnType<typeof stateAt>): void => {
    objects.strip = []
    objects.tile = null
    const trimmed = state.rounded ? trayCells : d.trm
    const cells =
      state.mode === 'raw'
        ? d.cells
        : state.mode === 'sh'
          ? d.sh
          : state.mode === 'tr'
            ? trimmed
            : []
    const lead = state.mode === 'sh' || state.mode === 'tr' ? cells.indexOf('1') : -1
    cells.forEach((character, index) => {
      let cube: Cube
      if (character === '.') {
        cube = makeCube(layers.cubes, stripPosition(index), palette.highlight, '.', palette.ink)
        cube.t.setAttribute('font-size', '16')
      } else if (index === lead)
        cube = makeCube(
          layers.cubes,
          stripPosition(index),
          palette.navy,
          character,
          palette.navyText,
        )
      else
        cube = makeCube(layers.cubes, stripPosition(index), palette.neutral, character, palette.ink)
      objects.strip.push(showCube(cube))
    })
    if (state.tile) {
      objects.tile = makeCube(
        layers.cubes,
        stripPosition(cells.length),
        palette.navy,
        `×2${sup(state.rounded ? d.eFinal : d.e)}`,
        palette.navyText,
      )
      objects.tile.t.setAttribute('font-size', '10')
      showCube(objects.tile)
    }
  }

  /** The position the stage shows finished, or null while a move is still playing. */
  let shownPosition: number | null = null

  const snap = (position: number): void => {
    shownPosition = position
    const where = lesson.flat[position]
    const move = lesson.steps[where.k].moves[where.m]
    reset(has('conv.fly', position) && !has('frac.pull', position), !has('hex.group', position))
    objects = {}
    const state = stateAt(position)
    buildRegister(state)
    buildStrip(state)
    objects.g = create('g', {}, layers.stage)
    move.stage(objects.g)
    if (position === first['norm.open']) {
      ringPolygon(stripPosition(d.L), palette.highlightEdge, 3)
      ringPolygon(stripPosition(d.P0), palette.highlightEdge, 3)
    }
    if (has('hex.group', position) && !has('hex.add', position)) showGroupRings(0)
    if (!measuring) writeView(has('hex.group', position) ? views.wide : views.base)
  }

  const numberText = (): string => (d.sg ? '−' : '+') + shorten(d.a, 14)

  // station 1: sign machine. It looks like the other machines on purpose: the number slides in, a
  // lamp on top lights green for plus or orange for minus, and a sign cube pops out of the lamp.
  const machineX = 226
  const plateTravel = 74
  const signPlate = (g: Element) => {
    const q = create('g', { 'data-plate': '' }, g)
    // The plate is sized to its text, and the number is printed on its top face, so it can never
    // hang over the edge.
    const halfLength = Math.max(1.7, (numberText().length * 10) / 40.2 + 0.5)
    box(q, 90, 126, halfLength, 1, 6, palette.slabTop)
    topLabel(q, 90, 120, numberText(), 'var(--color-ink)', 12)
    return q
  }
  const signMachine = (g: Element, lit: boolean) => {
    const q = create('g', { 'data-scanner': '' }, g)
    box(q, machineX, 126, 1.5, 1, 30, palette.navy)
    sideLabel(q, machineX, 126, 1, 30, 'sign?', palette.navyText, 14)
    box(
      q,
      machineX,
      90,
      0.35,
      0.35,
      8,
      lit ? (d.sg ? palette.sign : palette.frac) : palette.slabSide,
    )
    note(q, machineX, 22, 'sign machine')
    return q
  }
  const signCube = (g: Element): Cube =>
    showCube(makeCube(g, { x: machineX, y: 58 }, palette.sign, String(d.sg), palette.ink))

  // station 2: halving and doubling machines
  const leftMachine = { x: 60, y: 98 }
  const rightMachine = { x: 250, y: 98 }
  const leftBelt = { x: 89, y: 112 }
  const rightBelt = { x: 279, y: 112 }
  const machines = (g: Element) => {
    const q = create('g', {}, g)
    const monoWidthRatio = 0.6
    const fullTitleWidth = 'doubling machine'.length * monoWidthRatio * textUnits(10)
    const crowded = fullTitleWidth > rightMachine.x - leftMachine.x - textUnits(10)
    for (const [machine, label, title] of [
      [leftMachine, '÷2', crowded ? 'halving' : 'halving machine'],
      [rightMachine, '×2', crowded ? 'doubling' : 'doubling machine'],
    ] as const) {
      box(q, machine.x, machine.y, 1, 1, 24, palette.navy)
      topLabel(q, machine.x, machine.y - 24, label, palette.navyText, 13)
      note(q, machine.x, 14, title)
    }
    return q
  }
  // After the remainders are read last to first they sit on a second belt, in the new order. A
  // separate belt shows that the digits were taken from the far end, which a swap in place does not.
  const reversedRow = 1.9
  const needsReverse = d.hv.length > 1
  const leftSlot = (index: number, reversed: boolean): Point =>
    iso(leftBelt.x, leftBelt.y, index, reversed ? reversedRow : 0)
  const belts = (g: Element, reversed = false) => {
    const q = create('g', {}, g)
    const leftGroup = create('g', { 'data-left-belt': '' }, q)
    const leftOrigin = leftSlot(0, reversed)
    slabRow(leftGroup, leftOrigin.x, leftOrigin.y, 0, Math.max(1, d.hv.length) - 1, 0.55)
    slabRow(q, rightBelt.x, rightBelt.y, 0, Math.max(1, d.db.length) - 1, 0.55)
    note(
      q,
      leftBelt.x + 14,
      reversed ? 196 : 170,
      reversed ? 'read last to first' : 'remainders',
    ).setAttribute('data-left-note', '')
    note(q, rightBelt.x + 30, 170, 'digits')
    return q
  }
  const pillTextLimit = 18
  const shortOperandLimit = 5
  const sumText = (left: string, operator: string, right: string, tail = ''): string => {
    const full = `${left} ${operator} ${right}${tail}`
    if (full.length <= pillTextLimit) return full
    return `${shorten(left, shortOperandLimit)} ${operator} ${shorten(right, shortOperandLimit)}${tail}`
  }
  const halvingText = (step: ConvertData['hv'][number]): string =>
    step.skipped ? `… ${step.skipped} more …` : sumText(step.n, '÷ 2 =', step.q, ` r ${step.r}`)
  const doublingText = (step: ConvertData['db'][number]): string =>
    step.skipped ? `… ${step.skipped} more …` : sumText(step.v, '× 2 =', step.p)
  const shownLabel = (labels: string[], empty: string): string => {
    if (labels.length === 0) return empty
    if (!measuring) return labels[labels.length - 1]
    return labels.reduce((longest, label) => (label.length > longest.length ? label : longest))
  }
  const binaryStage = (g: Element, m: number): void => {
    machines(g)
    const reversed = m >= 3 && needsReverse
    belts(g, reversed)
    const halvingLabel = shownLabel(d.hv.map(halvingText), 'whole part is 0')
    const doublingLabel = shownLabel(d.db.map(doublingText), 'no fraction')
    objects.pl = pill(g, leftMachine.x, 44, 104, m >= 1 ? halvingLabel : shorten(d.w, 12))
    objects.pr = pill(g, rightMachine.x, 44, 112, m >= 2 ? doublingLabel : shorten(d.f, 12))
    let left = d.hv.length ? d.hv.map((step) => String(step.r)) : ['0']
    if (m >= 3) left = left.slice().reverse()
    objects.lc = []
    objects.rc = []
    if (m >= 1)
      left.forEach((character, index) => {
        objects.lc.push(
          showCube(makeCube(g, leftSlot(index, reversed), palette.neutral, character, palette.ink)),
        )
      })
    if (m >= 2)
      d.db.forEach((step, index) => {
        objects.rc.push(
          showCube(
            makeCube(
              g,
              iso(rightBelt.x, rightBelt.y, index, 0),
              palette.neutral,
              String(step.d),
              palette.ink,
            ),
          ),
        )
      })
  }
  const emit = (machine: Point, belt: Point, index: number, character: string): void => {
    const cube = showCube(
      makeCube(
        objects.g,
        { x: machine.x, y: machine.y + 18 },
        palette.neutral,
        character,
        palette.ink,
      ),
    )
    arc(cube, iso(belt.x, belt.y, index, 0), 520, 0, 16)
  }

  // station 3: shift counter
  const shiftMachine = (g: Element, count: number) => {
    const q = create('g', {}, g)
    box(q, 190, 112, 1.5, 1, 30, palette.navy)
    sideLabel(q, 190, 112, 1, 30, 'shift', palette.navyText, 14)
    note(
      q,
      190,
      158,
      d.swaps === 0
        ? 'the point stays'
        : d.dirn < 0
          ? '← the point moves left'
          : 'the point moves right →',
    )
    note(q, 190, 14, 'shift counter')
    objects.pc = pill(q, 190, 40, 96, `shifts: ${count}`)
    return q
  }

  // station 4: exponent adder
  const placeOrigin = { x: 175, y: 66 }
  const adder = (g: Element) => {
    const q = create('g', {}, g)
    box(q, 80, 108, 1.3, 1, 26, palette.exp)
    topLabel(q, 80, 108 - 26, '+', palette.ink, 16)
    note(q, 80, 14, 'exponent adder')
    return q
  }
  const exponentStage = (g: Element, m: number): void => {
    adder(g)
    objects.pad = pill(
      g,
      80,
      44,
      128,
      m >= 1 ? `${withMinus(d.eFinal)} + 127 = ${d.E}` : `n = ${signed(d.eFinal)}`,
    )
    objects.pc = []
    if (m >= 2) {
      slabRow(g, placeOrigin.x, placeOrigin.y, 0, 7, 0.55)
      d.tests.forEach((test, index) => {
        objects.pc.push(
          showCube(
            makeCube(
              g,
              iso(placeOrigin.x, placeOrigin.y, index, 0),
              palette.exp,
              String(test.bit),
              palette.ink,
              false,
              String(test.pv),
            ),
          ),
        )
      })
      objects.pl2 = pill(g, 238, 32, 112, 'left 0')
    }
  }

  // station 5: hide-the-1 press
  const trayOrigin = { x: 70, y: 98 }
  const tray = (g: Element) => {
    const q = create('g', {}, g)
    slabRow(q, trayOrigin.x, trayOrigin.y, 0, trayCells.length - 1, 0.55)
    note(q, trayOrigin.x, 12, 'hide-the-1 press')
    return q
  }
  const press = (g: Element) => {
    const q = create('g', {}, g)
    box(q, trayOrigin.x, trayOrigin.y - 44, 0.8, 0.8, 5, palette.slabSide)
    box(q, trayOrigin.x, trayOrigin.y - 48, 0.22, 0.22, 26, palette.mute)
    return q
  }
  const trayCube = (g: Element, index: number): Cube => {
    const color = index === 0 ? palette.navy : index === 1 ? palette.highlight : palette.frac
    const cube = makeCube(
      g,
      iso(trayOrigin.x, trayOrigin.y, index, 0),
      color,
      trayCells[index],
      index === 0 ? palette.navyText : palette.ink,
    )
    showCube(cube)
    if (index === 1) cube.t.setAttribute('font-size', '16')
    return cube
  }
  const fractionStage = (g: Element, m: number): void => {
    objects.trayGroup = tray(g)
    objects.tc = []
    for (let index = 0; index < trayCells.length; index += 1)
      if (m === 0 || index >= 2) objects.tc[index] = trayCube(g, index)
    objects.press = press(g)
  }

  // station 6: hex grouper
  const hexOrigin = { x: -100, y: 130 }
  const readerOrigin = { x: 205, y: 52 }
  const hexRow = (g: Element) => {
    const q = create('g', {}, g)
    slabRow(q, hexOrigin.x, hexOrigin.y, 0, 7, 0.55)
    return q
  }
  const reader = (g: Element) => {
    const q = create('g', {}, g)
    slabRow(q, readerOrigin.x, readerOrigin.y, 0, 3, 0.55)
    note(q, readerOrigin.x + 27, readerOrigin.y - 34, 'group reader')
    objects.rd = []
    for (let index = 0; index < 4; index += 1)
      objects.rd.push(
        showCube(
          makeCube(
            q,
            iso(readerOrigin.x, readerOrigin.y, index, 0),
            palette.neutral,
            '·',
            palette.ink,
            false,
            String([8, 4, 2, 1][index]),
          ),
        ),
      )
    objects.sum = create(
      'text',
      {
        x: readerOrigin.x + 27,
        y: readerOrigin.y + 74,
        'font-size': 11,
        'text-anchor': 'middle',
        fill: palette.ink,
        'font-family': 'var(--font-mono)',
      },
      q,
      '',
    )
    return q
  }
  const setReader = (group: number): void => {
    const info = d.groups[group]
    for (let index = 0; index < 4; index += 1) {
      objects.rd[index].t.textContent = info.b.charAt(index)
      setCubeColor(objects.rd[index], fieldColor[fieldOf(group * 4 + index)], false)
    }
    objects.sum.textContent = info.sum
  }
  const hexStage = (g: Element, m: number): void => {
    bitLineLabel(g)
    hexRow(g)
    reader(g)
    if (m >= 1) {
      for (let index = 0; index < 8; index += 1)
        showCube(
          makeCube(
            g,
            iso(hexOrigin.x, hexOrigin.y, index, 0),
            palette.navy,
            d.groups[index].hexd,
            palette.navyText,
          ),
        )
      setReader(7)
    }
    if (m >= 2)
      create(
        'text',
        {
          x: -30,
          y: 232,
          'font-size': 16,
          'font-weight': 500,
          'text-anchor': 'middle',
          fill: palette.ink,
          'font-family': 'var(--font-mono)',
        },
        g,
        `0x${d.hex}`,
      )
  }

  const build = (): StationsLesson => {
    const steps: Station[] = []
    // 1 SIGN
    steps.push({
      name: 'Sign',
      tag: 'SIGN',
      title: 'Check the sign',
      paragraphs: [
        'The first bit is the sign. It says if the number is plus or minus.',
        'A plus number gets 0. A minus number gets 1.',
      ],
      why: 'The computer stores the sign alone. The rest of the number is always positive.',
      words: [['Sign bit', 'one bit. 0 means plus. 1 means minus.']],
      rows: [
        `number = ${numberText()}`,
        `minus sign? ${d.sg ? 'yes' : 'no'}`,
        `sign bit = ${d.sg} (${d.sg ? 'minus' : 'plus'})`,
      ],
      from: [],
      moves: [
        {
          id: 'sign.open',
          caption: 'The number rolls toward the sign machine.',
          to: 1,
          duration: 700,
          stage: (g) => {
            signPlate(g)
            signMachine(g, false)
          },
          run: () => {
            intro(signPlate(objects.g), 400, 0)
            intro(signMachine(objects.g, false), 400, 100)
          },
        },
        {
          id: 'sign.check',
          caption: d.sg
            ? 'The machine sees a minus sign, so the sign bit is 1.'
            : 'The machine sees no minus sign, so the sign bit is 0.',
          to: 3,
          duration: 1100,
          stage: (g) => {
            signMachine(g, true)
            objects.c = signCube(g)
          },
          run: () => {
            const plate =
              (objects.g as Element).querySelector('[data-plate]') ?? signPlate(objects.g)
            // The number slides into the machine and fades; then the lamp lights and the cube pops out.
            animate(0, 1, 600, 0, 'easeInCubic', (value) => {
              plate.setAttribute('transform', `translate(${plateTravel * value},0)`)
              plate.setAttribute('opacity', String(1 - value))
            })
            later(() => {
              objects.g.querySelectorAll('[data-scanner]').forEach((node: Element) => {
                node.remove()
              })
              signMachine(objects.g, true)
              const cube = signCube(objects.g)
              cube.op = 0
              cube.y += 24
              applyCube(cube)
              tweenCube(cube, { x: machineX, y: 58, op: 1 }, 450, 0, 'easeOutBack')
              objects.c = cube
            }, 600)
          },
        },
        {
          id: 'sign.fly',
          caption: 'The sign block moves into the first slot of the register.',
          to: 3,
          duration: 1000,
          stage: () => {},
          run: () => {
            const cube = objects.c as Cube
            layers.fly.appendChild(cube.g)
            arc(cube, registerPosition(0), 900, 0, 26)
            fadeOut(objects.g, 500, 100)
          },
        },
      ],
    })
    // 2 BINARY
    const halvingCount = Math.max(1, d.hv.length)
    const doublingCount = Math.max(1, d.db.length)
    const binaryRows = [`whole part = ${d.w} · fraction part = ${d.f}`]
    if (d.hv.length)
      for (const step of d.hv) binaryRows.push(`${step.n} ÷ 2 = ${step.q} remainder ${step.r}`)
    else binaryRows.push('whole part is 0 → its digit is 0')
    if (d.db.length)
      for (const step of d.db) binaryRows.push(`${step.v} × 2 = ${step.p} → digit ${step.d}`)
    else binaryRows.push('fraction part is 0 → no digits')
    binaryRows.push(
      `remainders, last to first = ${d.wb}`,
      `digits, first to last = ${d.fb || '—'}`,
      `binary number = ${d.cells.join('')}`,
    )
    steps.push({
      name: 'Binary',
      tag: 'BINARY',
      title: 'Write the number in binary',
      paragraphs: [
        'Split the number at the point. The whole part and the fraction part use different machines.',
        'Halving gives the whole digits, last digit first. Doubling gives the fraction digits, first digit first.',
      ],
      why: 'Computers store only 0s and 1s. So we rewrite the number in base 2.',
      words: [
        ['Remainder', 'what is left after a divide. Here it is 0 or 1.'],
        ['Base 2', 'a number system with two digits, 0 and 1.'],
      ],
      rows: binaryRows,
      from: [],
      moves: [
        {
          id: 'conv.open',
          caption:
            'Two machines. The halving machine takes the whole part. The doubling machine takes the fraction part.',
          to: 1,
          duration: 900,
          stage: (g) => binaryStage(g, 0),
          run: () => {
            intro(machines(objects.g), 500, 0)
            intro(belts(objects.g), 500, 120)
            objects.pl = pill(objects.g, leftMachine.x, 44, 104, shorten(d.w, 12))
            objects.pr = pill(objects.g, rightMachine.x, 44, 112, shorten(d.f, 12))
            intro(objects.pl.g, 500, 240)
            intro(objects.pr.g, 500, 240)
          },
        },
        {
          id: 'conv.halve',
          caption: d.hv.length
            ? 'Divide by 2 again and again. Each remainder drops onto the belt.'
            : 'The whole part is 0. Its digit is 0.',
          to: 1 + halvingCount,
          duration: halvingCount * 650 + 300,
          stage: (g) => binaryStage(g, 1),
          run: () => {
            if (!d.hv.length) {
              later(() => {
                objects.pl.write('whole part is 0')
                emit(leftMachine, leftBelt, 0, '0')
              }, 0)
              return
            }
            d.hv.forEach((step, k) => {
              later(() => {
                objects.pl.write(halvingText(step))
                emit(leftMachine, leftBelt, k, String(step.r))
              }, k * 650)
            })
          },
        },
        {
          id: 'conv.double',
          caption: d.db.length
            ? 'Multiply by 2 again and again. The part before the point is the next digit.'
            : 'The fraction part is 0, so there are no digits.',
          to: 1 + halvingCount + doublingCount,
          duration: doublingCount * 650 + 300,
          stage: (g) => binaryStage(g, 2),
          run: () => {
            d.db.forEach((step, k) => {
              later(() => {
                objects.pr.write(doublingText(step))
                emit(rightMachine, rightBelt, k, String(step.d))
              }, k * 650)
            })
          },
        },
        {
          id: 'conv.flip',
          caption:
            d.hv.length > 1
              ? 'The remainders came out last digit first. Flip them to read the whole part.'
              : 'One digit needs no flip. The fraction digits are already in order.',
          to: 1 + halvingCount + doublingCount + 2,
          duration: needsReverse ? 1100 + d.hv.length * 260 : 1100,
          stage: (g) => binaryStage(g, 3),
          run: () => {
            const count = objects.lc.length
            if (count > 1) {
              // The last remainder is taken first and placed first on a new belt, then the one before
              // it, and so on. Each cube hops over on its own, so none of them cross or overlap.
              const cubes = objects.lc as Cube[]
              const newBelt = create('g', {}, objects.g)
              // The new belt goes behind the cubes, never over them.
              ;(objects.g as Element).insertBefore(newBelt, (objects.g as Element).firstChild)
              const origin = leftSlot(0, true)
              slabRow(newBelt, origin.x, origin.y, 0, count - 1, 0.55)
              intro(newBelt, 400, 0)
              const oldNote = (objects.g as Element).querySelector('[data-left-note]')
              if (oldNote) fadeOut(oldNote, 300, 0)
              fadeIn(note(objects.g, leftBelt.x + 14, 196, 'read last to first'), 400, 600)
              const oldBelt = (objects.g as Element).querySelector('[data-left-belt]')
              if (oldBelt) fadeOut(oldBelt, 400, 300 + count * 260)
              // Cubes on the new belt are drawn farthest first, or a nearer cube would be covered by
              // one that is farther away. This runs when each cube lands.
              const depthOrder = cubes.slice().reverse()
              const settle = (): void => {
                for (const cube of depthOrder) cube.g.parentNode?.appendChild(cube.g)
              }
              for (let k = count - 1; k >= 0; k -= 1) {
                const slot = count - 1 - k
                arc(cubes[k], leftSlot(slot, true), 600, 350 + slot * 260, 24, settle)
              }
            }
          },
        },
        {
          id: 'conv.fly',
          caption: 'Both belts send their digits to the number strip. The point goes between them.',
          to: 1 + halvingCount + doublingCount + 3,
          duration: d.cells.length * 150 + 900,
          stage: () => {},
          run: () => {
            fadeIn(drawStrip(layers.fixed), 400, 0)
            const wholeCount = objects.lc.length
            ;(objects.lc as Cube[]).forEach((cube, k) => {
              layers.fly.appendChild(cube.g)
              arc(cube, stripPosition(k), 750, k * 150, 22 + k * 6)
            })
            const spot = stripPosition(wholeCount)
            const point = makeCube(
              layers.fly,
              { x: spot.x, y: spot.y - 26 },
              palette.highlight,
              '.',
              palette.ink,
            )
            point.t.setAttribute('font-size', '16')
            point.op = 0
            applyCube(point)
            tweenCube(
              point,
              { x: spot.x, y: spot.y, op: 1 },
              500,
              wholeCount * 150 + 200,
              'easeOutBounce',
            )
            ;(objects.rc as Cube[]).forEach((cube, k) => {
              layers.fly.appendChild(cube.g)
              arc(
                cube,
                stripPosition(Math.min(wholeCount + 1 + k, d.cells.length - 1)),
                750,
                (wholeCount + 1 + k) * 150,
                22 + k * 6,
              )
            })
            fadeOut(objects.g, 500, 0)
          },
        },
      ],
    })
    // 3 NORMALIZE
    const shiftRows = Math.max(1, d.swaps)
    const raw = d.cells.join('')
    const normalizeRows = [`binary number = ${raw}`]
    if (d.swaps === 0) normalizeRows.push(`no shift needed → ${raw} × 2⁰`)
    else
      for (let step = 1; step <= d.swaps; step += 1)
        normalizeRows.push(
          `shift ${step}: ${d.ss[step].join('')} × 2${sup(d.dirn < 0 ? step : -step)}`,
        )
    if (d.lz > 0) normalizeRows.push(`remove the leading zeros → ${d.trm.join('')}`)
    normalizeRows.push(`n = ${signed(d.e)} → the number is ${d.trm.join('')} × 2${sup(d.e)}`)
    const normalizeMoves: StationMove[] = [
      {
        id: 'norm.open',
        caption:
          'Normal form has one digit 1 before the point. The rings mark the first 1 and the point.',
        to: 1,
        duration: 900,
        stage: (g) => {
          objects.mg = shiftMachine(g, 0)
        },
        run: () => {
          objects.mg = shiftMachine(objects.g, 0)
          intro(objects.mg, 500, 0)
          ringPolygon(stripPosition(d.L), palette.highlightEdge, 3)
          ringPolygon(stripPosition(d.P0), palette.highlightEdge, 3)
          fadeIn(layers.ring, 500, 300)
        },
      },
      {
        id: 'norm.shift',
        caption: d.swaps
          ? 'Move the point one place at a time. Count the places.'
          : 'The point is already in the right place.',
        to: 1 + shiftRows,
        duration: d.swaps * 750 + 800,
        stage: (g) => {
          objects.mg = shiftMachine(g, d.shiftTotal)
        },
        run: () => {
          const current = (objects.strip as Cube[]).slice()
          let pointIndex = d.P0
          const lead = objects.strip[d.L] as Cube
          fadeOut(layers.ring, 300, 0)
          for (let step = 0; step < d.swaps; step += 1) {
            later(
              () => {
                const target = pointIndex + d.dirn
                const a = current[pointIndex]
                const b = current[target]
                // The point hops high over the digit while the digit slides under it, and the point is
                // drawn last. The two cubes never occupy the same height at the same moment.
                a.g.parentNode?.appendChild(a.g)
                arc(a, stripPosition(target), 600, 0, 40)
                arc(b, stripPosition(pointIndex), 600, 0, 0)
                animate(0, 1, 600, 0, 'easeInOutQuad', (value) => {
                  a.sc = 1 - 0.18 * Math.sin(Math.PI * value)
                  applyCube(a)
                })
                current[pointIndex] = b
                current[target] = a
                pointIndex = target
                // When the swap is over, cubes are put back in depth order (farther ones first), so
                // the point never covers a digit that is nearer to the viewer.
                const settled = current.slice()
                later(() => {
                  for (const cube of settled) cube.g.parentNode?.appendChild(cube.g)
                }, 620)
                objects.pc.write(`shifts: ${d.shiftCounts[step]}`)
              },
              300 + step * 750,
            )
          }
          later(
            () => {
              setCubeColor(lead, palette.navy, false)
              lead.t.setAttribute('fill', palette.navyText)
            },
            300 + d.swaps * 750,
          )
        },
      },
    ]
    if (d.lz > 0) {
      normalizeMoves.push({
        id: 'norm.trim',
        caption: 'The zeros before the 1 are not needed. They fall away.',
        to: 2 + shiftRows,
        duration: 1100,
        stage: (g) => {
          objects.mg = shiftMachine(g, d.shiftTotal)
        },
        run: () => {
          ;(objects.strip as Cube[]).forEach((cube, index) => {
            if (index < d.lz)
              tweenCube(cube, { x: cube.x, y: cube.y + 30, op: 0 }, 500, index * 80, 'easeInQuad')
            else arc(cube, stripPosition(index - d.lz), 700, 300, 0)
          })
        },
      })
    }
    normalizeMoves.push({
      id: 'norm.tile',
      caption: `The count n goes to the strip as a tile: × 2${sup(d.e)}.`,
      to: normalizeRows.length,
      duration: 1300,
      stage: () => {},
      run: () => {
        const cube = makeCube(
          layers.fly,
          { x: 190, y: 130 },
          palette.navy,
          `×2${sup(d.e)}`,
          palette.navyText,
        )
        cube.t.setAttribute('font-size', '10')
        showCube(cube)
        arc(cube, stripPosition(d.trm.length), 900, 200, 40)
        fadeOut(objects.g, 500, 0)
      },
    })
    steps.push({
      name: 'Normalize',
      tag: 'NORMALIZE',
      title: 'Move the point',
      paragraphs: [
        'Normal form puts exactly one digit 1 before the point.',
        'Move the point one place at a time. Each place multiplies the number by 2, or by ½. Count the places.',
      ],
      why: 'Every number then looks like 1.something × 2ⁿ. The format needs only the something and n.',
      words: [
        ['Normal form', '1.something × 2ⁿ.'],
        ['Shift', 'one move of the point by one place.'],
      ],
      rows: normalizeRows,
      moves: normalizeMoves,
      from: [],
    })
    // 4 EXPONENT
    const exponentRows = [
      `n = ${signed(d.eFinal)} (the tile from the strip)`,
      `stored exponent = n + 127 = ${withMinus(d.eFinal)} + 127 = ${d.E}`,
    ]
    for (const test of d.tests)
      exponentRows.push(
        `${test.rem}${test.fit ? ' ≥ ' : ' < '}${test.pv} → bit ${test.bit}${test.fit ? ` left ${test.rem - test.pv}` : ''}`,
      )
    exponentRows.push(`exponent bits = ${d.eb}`)
    steps.push({
      name: 'Exponent',
      tag: 'EXPONENT',
      title: 'Add the bias',
      paragraphs: [
        'The format has no minus sign for n. So it adds a bias of 127.',
        'Then it writes the sum in binary. Test the place values from 128 down to 1. Does the left-over value fit?',
      ],
      why: 'The stored exponent is always positive. So tiny numbers and huge numbers both fit.',
      words: [
        ['Bias', 'a fixed number added to n. Here it is 127.'],
        ['Stored exponent', 'n + 127, written in 8 bits.'],
      ],
      rows: exponentRows,
      from: [],
      moves: [
        {
          id: 'exp.in',
          caption: 'The count n travels from the strip to the exponent adder.',
          to: 1,
          duration: 1300,
          stage: (g) => exponentStage(g, 0),
          run: () => {
            const tile = objects.tile as Cube | null
            if (tile) {
              layers.fly.appendChild(tile.g)
              arc(tile, { x: 80, y: 66 }, 900, 0, 30, () =>
                tweenCube(tile, { x: 80, y: 76, op: 0 }, 300, 0, 'linear'),
              )
            }
            objects.mg = adder(objects.g)
            intro(objects.mg, 500, 0)
            objects.pad = pill(objects.g, 80, 44, 128, `n = ${signed(d.eFinal)}`)
            fadeIn(objects.pad.g, 500, 700)
          },
        },
        {
          id: 'exp.add',
          caption: 'The adder adds the bias, 127.',
          to: 2,
          duration: 1400,
          stage: (g) => exponentStage(g, 1),
          run: () => {
            const cube = makeCube(
              objects.g,
              { x: 80, y: 36 },
              palette.highlight,
              '127',
              palette.ink,
            )
            cube.t.setAttribute('font-size', '10')
            cube.op = 0
            applyCube(cube)
            tweenCube(cube, { x: 80, y: 70, op: 1 }, 500, 0, 'easeOutBounce')
            later(() => {
              objects.pad.write(`${withMinus(d.eFinal)} + 127 = ${d.E}`)
              tweenCube(cube, { x: 80, y: 78, op: 0 }, 350, 0, 'linear')
            }, 750)
          },
        },
        {
          id: 'exp.test',
          caption: 'Test the place values from 128 down to 1. Does the left-over value fit?',
          to: 10,
          duration: 900 + 8 * 520 + 400,
          stage: (g) => exponentStage(g, 2),
          run: () => {
            const slab = create('g', {}, objects.g)
            slabRow(slab, placeOrigin.x, placeOrigin.y, 0, 7, 0.55)
            intro(slab, 400, 0)
            objects.pc = []
            d.tests.forEach((test, index) => {
              const cube = makeCube(
                objects.g,
                iso(placeOrigin.x, placeOrigin.y, index, 0),
                palette.pending,
                '?',
                palette.mute,
                true,
                String(test.pv),
              )
              cube.op = 0
              cube.y -= 24
              applyCube(cube)
              tweenCube(cube, { x: cube.x, y: cube.y + 24, op: 1 }, 450, index * 40, 'easeOutCubic')
              objects.pc.push(cube)
            })
            objects.pl2 = pill(objects.g, 238, 32, 112, `left ${d.E}`)
            fadeIn(objects.pl2.g, 400, 300)
            d.tests.forEach((test, index) => {
              later(
                () => {
                  objects.pl2.write(`left ${test.rem}${test.fit ? ' ≥ ' : ' < '}${test.pv}`)
                  flip(objects.pc[index], String(test.bit), 0, palette.exp)
                },
                900 + index * 520,
              )
            })
            later(
              () => {
                objects.pl2.write('left 0')
              },
              900 + 8 * 520,
            )
          },
        },
        {
          id: 'exp.fly',
          caption: 'The 8 exponent blocks move into the exponent field.',
          to: 11,
          duration: 8 * 120 + 900,
          stage: () => {},
          run: () => {
            ;(objects.pc as Cube[]).forEach((cube, index) => {
              cube.sub?.setAttribute('opacity', '0')
              layers.fly.appendChild(cube.g)
              arc(cube, registerPosition(1 + index), 750, index * 120, 26 + index * 4)
            })
            fadeOut(objects.g, 500, 0)
          },
        },
      ],
    })
    // 5 FRACTION
    const keptCount = d.fd.length
    steps.push({
      name: 'Fraction',
      tag: 'FRACTION',
      title: 'Hide the 1, fill the fraction',
      paragraphs: [
        'A normal number always starts with 1. That 1 is hidden, so it is not stored.',
        'Copy the digits after the point into the fraction slots, starting at the left. Fill the rest with zeros.',
      ],
      why: 'Hiding the 1 gives one extra digit of detail for free.',
      words: [
        ['Hidden bit', 'the leading 1 that is not stored.'],
        ['Padding', 'zeros added so the fraction has 23 digits.'],
      ],
      rows: [
        `normal form = ${trayCells.join('')} × 2${sup(d.eFinal)}`,
        `hide the leading 1 and the point → keep ${d.fd || '—'}`,
        `copy the ${keptCount} kept digits into the fraction, from the left`,
        `pad with zeros to 23 digits → ${d.frac}`,
      ],
      from: [],
      moves: [
        {
          id: 'frac.pull',
          caption: 'The digits move from the strip to the hide-the-1 press.',
          to: 1,
          duration: 800 + trayCells.length * 110 + 300,
          stage: (g) => fractionStage(g, 0),
          run: () => {
            const stripGroup = layers.fixed.querySelector('[data-strip]')
            if (stripGroup) fadeOut(stripGroup, 500, 400 + trayCells.length * 110)
            intro(tray(objects.g), 500, 0)
            objects.press = press(objects.g)
            intro(objects.press, 500, 200)
            if (!objects.strip || objects.strip.length === 0) {
              // Special-value lessons have no strip: the pattern digits drop in from above the tray.
              objects.strip = trayCells.map((character, index) => {
                const color =
                  index === 0 ? palette.navy : index === 1 ? palette.highlight : palette.frac
                const spot = iso(trayOrigin.x, trayOrigin.y, index, -2.5)
                const cube = makeCube(
                  layers.cubes,
                  spot,
                  color,
                  character,
                  index === 0 ? palette.navyText : palette.ink,
                )
                cube.op = 0
                applyCube(cube)
                tweenCube(cube, { x: spot.x, y: spot.y, op: 1 }, 400, index * 60, 'easeOutCubic')
                return cube
              })
            }
            trayCells.forEach((_character, index) => {
              const cube = objects.strip[index] as Cube
              layers.fly.appendChild(cube.g)
              arc(
                cube,
                iso(trayOrigin.x, trayOrigin.y, index, 0),
                750,
                index * 110,
                24 + index * 5,
                () => {
                  if (index >= 2) setCubeColor(cube, palette.frac, false)
                },
              )
            })
            objects.tc = objects.strip
          },
        },
        {
          id: 'frac.hide',
          caption:
            'The leading 1 is always there, so it is not stored. The point is not stored either.',
          to: 2,
          duration: 1500,
          stage: (g) => fractionStage(g, 1),
          run: () => {
            const pressGroup = objects.press as SVGElement
            const lead = objects.tc[0] as Cube
            const point = objects.tc[1] as Cube
            animate(0, 1, 450, 0, 'easeInQuad', (value) =>
              pressGroup.setAttribute('transform', `translate(0,${28 * value})`),
            )
            later(() => {
              animate(1, 0, 300, 0, 'easeOutQuad', (value) => {
                lead.sc = Math.max(value, 0.05)
                lead.op = value
                applyCube(lead)
              })
              tweenCube(point, { x: point.x, y: point.y + 26, op: 0 }, 350, 0, 'easeInQuad')
            }, 450)
            later(
              () =>
                animate(0, 1, 400, 0, 'easeInOutQuad', (value) =>
                  pressGroup.setAttribute('transform', `translate(0,${28 * (1 - value)})`),
                ),
              850,
            )
          },
        },
        {
          id: 'frac.copy',
          caption: 'The kept digits go into the fraction field, from the left.',
          to: 3,
          duration: 900 + keptCount * 110,
          stage: () => {},
          run: () => {
            for (let index = 2; index < trayCells.length; index += 1) {
              const cube = objects.tc[index] as Cube
              if (index - 2 >= keptCount) {
                fadeOut(cube.g, 300, 0)
                continue
              }
              layers.fly.appendChild(cube.g)
              arc(
                cube,
                registerPosition(9 + index - 2),
                750,
                (index - 2) * 110,
                24 + (index - 2) * 5,
              )
            }
            fadeOut(objects.g, 500, 0)
          },
        },
        {
          id: 'frac.pad',
          caption:
            d.frac.length > keptCount && d.frac.slice(keptCount).includes('1')
              ? 'The remaining digits fill the rest of the 23 slots.'
              : 'Zeros fill the rest of the 23 slots.',
          to: 4,
          duration: (23 - keptCount) * 30 + 800,
          stage: () => {},
          run: () => {
            for (let index = keptCount; index < 23; index += 1) {
              const spot = registerPosition(9 + index)
              const cube = makeCube(
                layers.fly,
                { x: spot.x, y: spot.y - 26 },
                palette.frac,
                d.frac.charAt(index),
                palette.ink,
              )
              cube.op = 0
              applyCube(cube)
              tweenCube(
                cube,
                { x: spot.x, y: spot.y, op: 1 },
                450,
                (index - keptCount) * 30,
                'easeOutCubic',
              )
            }
          },
        },
      ],
    })
    // 6 HEX
    const hexRows = [`bits = ${d.sg} ${d.eb} ${d.frac}`]
    d.groups.forEach((group, index) => {
      hexRows.push(
        `group ${index + 1}: ${group.b} → ${group.sum}${Number.parseInt(group.b, 2) > 9 ? ` → ${group.hexd}` : ''}`,
      )
    })
    hexRows.push(`hex = 0x${d.hex}`)
    steps.push({
      name: 'Hex',
      tag: 'HEX',
      title: 'Write it in hex',
      paragraphs: [
        '32 bits are hard to read. Group them in fours.',
        'Each group becomes one hex digit. Add the place values 8, 4, 2 and 1 for the bits that are 1.',
      ],
      why: 'Hex is a short way to write binary. One hex digit equals four bits.',
      words: [['Hex', 'base 16. The digits are 0 to 9, then A to F.']],
      rows: hexRows,
      from: [],
      moves: [
        {
          id: 'hex.group',
          caption: 'The 32 bits come together in one line. The ring marks the first four.',
          to: 1,
          // The last cube starts 31 * 30 ms late and then travels for 800 ms. The move must last
          // that long, or the stage redraws it early and the cubes jump into the line.
          duration: 31 * 30 + 800,
          stage: (g) => hexStage(g, 0),
          settled: true,
          run: () => {
            // The register itself turns into the line: each cube travels to its place and shrinks,
            // and the slabs it stood on fade away.
            const slabs = layers.fixed.querySelector('[data-register-slabs]')
            if (slabs) fadeOut(slabs, 500, 300)
            // The view widens while the cubes travel, because a line of 32 full-size cubes is wider
            // than the register. The cubes keep their look and size; only the scene zooms out.
            animateView(views.base, views.wide, 900)
            ;(objects.regCubes as (Cube | undefined)[]).forEach((cube, index) => {
              if (cube) arc(cube, bitLinePosition(index), 800, index * 30, 22)
            })
            fadeIn(bitLineLabel(objects.g), 500, 600)
            intro(hexRow(objects.g), 500, 200)
            intro(reader(objects.g), 500, 350)
            showGroupRings(0)
            fadeIn(layers.ring, 400, 1100)
          },
        },
        {
          id: 'hex.add',
          caption: 'Add the place values 8, 4, 2 and 1 for every bit that is 1.',
          to: 9,
          duration: 8 * 620 + 500,
          stage: (g) => hexStage(g, 1),
          run: () => {
            d.groups.forEach((group, index) => {
              later(() => {
                setReader(index)
                showGroupRings(index)
                layers.ring.setAttribute('opacity', '1')
                const cube = makeCube(
                  objects.g,
                  { x: bitLinePosition(index * 4 + 1).x, y: bitLinePosition(index * 4 + 1).y },
                  palette.navy,
                  group.hexd,
                  palette.navyText,
                )
                cube.op = 0
                applyCube(cube)
                animate(0, 1, 200, 0, 'linear', (value) => {
                  cube.op = value
                  applyCube(cube)
                })
                arc(cube, iso(hexOrigin.x, hexOrigin.y, index, 0), 520, 150, 18)
                // Once this group has turned into its hex digit, its rings go away.
                later(clearRings, 600)
              }, index * 620)
            })
          },
        },
        {
          id: 'hex.done',
          caption: `Read the 8 digits in order. The result is 0x${d.hex}.`,
          to: 10,
          duration: 900,
          stage: (g) => hexStage(g, 2),
          run: () => {
            fadeOut(layers.ring, 500, 0)
            fadeIn(
              create(
                'text',
                {
                  x: -30,
                  y: 232,
                  'font-size': 16,
                  'font-weight': 500,
                  'text-anchor': 'middle',
                  fill: palette.ink,
                  'font-family': 'var(--font-mono)',
                },
                objects.g,
                `0x${d.hex}`,
              ),
              500,
              0,
            )
          },
        },
      ],
    })
    // Pick and order the stations for this lesson. A "note" is a short machine that states one case.
    const byKind: Record<string, Station> = {
      sign: steps[0],
      binary: steps[1],
      normalize: steps[2],
      exponent: steps[3],
      fraction: steps[4],
      hex: steps[5],
    }
    const noteStation = (item: Extract<PlanItem, object>, index: number): Station => {
      // Everything sits in the upper part of the stage, above the strip and its label, so a note
      // never covers the number that may still be on the strip.
      const drawNote = (g: Element): SVGElement => {
        const q = create('g', {}, g)
        note(q, 150, 12, 'what happens here')
        pill(q, 150, 34, Math.max(120, item.note.length * 7.4 + 24), item.note)
        box(q, 150, 96, 1.5, 1, 30, palette.navy)
        sideLabel(q, 150, 96, 1, 30, item.label, palette.navyText, item.label.length > 6 ? 10 : 13)
        if (item.broken) {
          const flag = pill(q, 150, 122, item.broken.length * 8 + 28, item.broken)
          const rect = flag.g.querySelector('rect')
          rect?.setAttribute('fill', 'var(--color-danger-fill)')
          rect?.setAttribute('stroke', 'var(--color-danger-ink)')
        }
        item.lines.slice(0, 2).forEach((line, order) => {
          pill(q, 150, 138 + order * 25, Math.max(120, line.length * 7.4 + 24), line)
        })
        return q
      }
      return {
        name: item.label,
        tag: item.label,
        title: item.note,
        paragraphs: ['', ''],
        why: '',
        words: [],
        rows: [],
        from: [],
        moves: [
          {
            id: `note.${index}`,
            caption: item.note,
            to: 1,
            duration: 1100,
            stage: (g) => {
              drawNote(g)
            },
            run: () => {
              intro(drawNote(objects.g), 500, 0)
            },
          },
          {
            // The machine leaves when it has said its piece, as every other machine does, so the
            // next station starts on a clear stage.
            id: `note.${index}.done`,
            caption: item.note,
            to: 1,
            duration: 600,
            stage: () => {},
            run: () => {
              fadeOut(objects.g, 450, 0)
            },
          },
        ],
      }
    }
    // Copy first: `steps` is emptied below, and the default plan is all six stations.
    const chosen = plan
      ? plan.map((item, index) =>
          typeof item === 'string' ? byKind[item] : noteStation(item, index),
        )
      : steps.slice()
    steps.length = 0
    steps.push(...chosen)

    const flat: { k: number; m: number }[] = []
    first = {}
    steps.forEach((step, k) => {
      step.moves.forEach((move, m) => {
        step.from[m] = m ? step.moves[m - 1].to : 0
        flat.push({ k, m })
        first[move.id] = flat.length - 1
      })
    })
    return { steps, flat, first: steps.map((_step, k) => flat.findIndex((entry) => entry.k === k)) }
  }

  lesson = build()

  /**
   * Fits the viewBox to the real content. Every position of the lesson is drawn once and the union
   * of the bounding boxes is used, so nothing a move draws or flies through is ever clipped.
   */
  type View = { x: number; y: number; width: number; height: number }
  let views: { base: View; wide: View } = {
    base: { x: 0, y: 0, width: 380, height: 345 },
    wide: { x: 0, y: 0, width: 380, height: 345 },
  }
  const writeView = (view: View, syncText = true): void => {
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`)
    if (syncText) onViewChange()
  }
  const animateView = (from: View, to: View, milliseconds: number): void => {
    // The text floor already follows the smallest scale of the lesson, so it only needs syncing
    // once the zoom ends. Doing it each frame forces layout and restyles every label mid-move.
    animate(
      0,
      1,
      milliseconds,
      0,
      'easeInOutCubic',
      (value) => {
        writeView(
          {
            x: from.x + (to.x - from.x) * value,
            y: from.y + (to.y - from.y) * value,
            width: from.width + (to.width - from.width) * value,
            height: from.height + (to.height - from.height) * value,
          },
          false,
        )
      },
      onViewChange,
    )
  }
  /**
   * Fits the viewBox to the real content. Every position of the lesson is drawn once. Stations
   * before the hex step share one view; the hex step, where the register becomes a long line, gets
   * a wider one that the scene zooms out to. Nothing a move draws or flies through is clipped.
   */
  const fitViewBox = (margin: number): void => {
    const empty = () => ({
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    })
    const base = empty()
    const wide = empty()
    svg.removeAttribute('viewBox')
    measuring = true
    for (let position = 0; position < lesson.flat.length; position += 1) {
      snap(position)
      const box = svg.getBBox()
      for (const target of has('hex.group', position) ? [wide] : [base, wide]) {
        target.minX = Math.min(target.minX, box.x)
        target.minY = Math.min(target.minY, box.y)
        target.maxX = Math.max(target.maxX, box.x + box.width)
        target.maxY = Math.max(target.maxY, box.y + box.height)
      }
    }
    measuring = false
    // The measuring pass leaves whatever it drew last on the stage.
    shownPosition = null
    const toView = (box: ReturnType<typeof empty>): View => ({
      x: box.minX - margin,
      y: box.minY - margin,
      width: box.maxX - box.minX + margin * 2,
      height: box.maxY - box.minY + margin * 2,
    })
    // The wide view must contain the base view so the zoom out never crops anything.
    wide.minX = Math.min(wide.minX, base.minX)
    wide.minY = Math.min(wide.minY, base.minY)
    wide.maxX = Math.max(wide.maxX, base.maxX)
    wide.maxY = Math.max(wide.maxY, base.maxY)
    views = { base: toView(base), wide: toView(wide) }
    writeView(views.base)
  }
  fitViewBox(8)

  /** Draws position `position`. Moving forward by one plays the move; anything else draws it finished. */
  const go = (position: number, previous: number, forcePlay = false): void => {
    stopAnimations()
    const where = lesson.flat[position]
    const move = lesson.steps[where.k].moves[where.m]
    if ((previous === position - 1 && previous >= 0) || forcePlay) {
      // The previous move normally ended with its finished state still on the stage. Drawing it
      // again would tear the whole scene down for nothing.
      if (previous >= 0) {
        if (shownPosition !== previous) snap(previous)
      } else {
        reset()
        objects = { g: create('g', {}, layers.stage), strip: [] }
      }
      shownPosition = null
      move.run()
      later(() => {
        if (move.settled) shownPosition = position
        else snap(position)
      }, move.duration + 250)
    } else snap(position)
  }

  return {
    lesson,
    go,
    refit: () => fitViewBox(8),
    get views() {
      return views
    },
    stop: stopAnimations,
  }
}
