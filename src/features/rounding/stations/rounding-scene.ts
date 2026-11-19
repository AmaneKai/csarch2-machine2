import { superscript } from '../../../shared/lib/text'
import {
  animate,
  applyCube,
  type Cube,
  create,
  iso,
  later,
  makeCube,
  palette,
  type Point,
  slabRow,
  stopAnimations,
  tweenCube,
} from '../../../shared/ui/scene-kit'
import { type Decision, type Method, methods, type RoundingData } from './rounding-data'

/** The elements of the host component that the scene draws into or toggles. */
export type RoundingDom = {
  digitsSvg: SVGSVGElement
  tankSvg: SVGSVGElement
  lineSvg: SVGSVGElement
  resultSvg: SVGSVGElement
  panel: (id: 'A' | 'B' | 'C' | 'D', visible: boolean, opacity?: number) => void
  tankWrap: (visible: boolean) => void
  barLabel: (text: string) => void
  tableRow: (method: Method, cells: [string, string, string] | null, hot?: boolean) => void
}

type PanelState = {
  pA: 0 | 1
  digits: 0 | 1 | 2
  bar: 0 | 1
  pB: 0 | 1
  ticks: 0 | 1
  dot: 'off' | 'home' | 'at'
  dotAt: number | null
  lr: 0 | 1 | 2
  mid: 0 | 1
  chosen: number | null
  tie: boolean
  pC: 0 | 1
  res: boolean | null
  pD: 0 | 1
  tbl: Method[]
  /** The tie-breaker: the last kept bit of L and R is spelled out and the even one glows. */
  parity: 0 | 1
  /** The near-miss: the value is pushed a hair past the middle, so it is no longer a tie. */
  nudge: 0 | 1
}
const defaultState: PanelState = {
  pA: 0,
  digits: 0,
  bar: 0,
  pB: 0,
  ticks: 0,
  dot: 'off',
  dotAt: null,
  lr: 0,
  mid: 0,
  chosen: null,
  tie: false,
  pC: 0,
  res: null,
  pD: 0,
  tbl: [],
  parity: 0,
  nudge: 0,
}

export type RoundingMove = { patch: Partial<PanelState>; anim: () => void; duration: number }
export type RoundingStation = { name: string; moves: RoundingMove[] }
export type RoundingFocus = 'methods' | 'ties'

const ballRadius = 8
const pillarTop = 22
const ballTop = pillarTop + ballRadius
const lineOrigin = { x: 100, y: 40, len: 14 }
const tankOrigin = { x: 110, y: 20, length: 7, height: 10 }
const places = ['1', '½', '¼', '⅛', '1/16', '1/32', '1/64', '1/128', '1/256', '1/512']

const trim = (value: number): string => String(Number.parseFloat(value.toFixed(6)))
const format = (value: number): string => (value < -1e-12 ? '−' : '') + trim(Math.abs(value))

const shade = (color: string, factor: number): string =>
  `color-mix(in srgb, ${color}, black ${Math.round((1 - factor) * 100)}%)`

export const createRoundingStations = (
  dom: RoundingDom,
  data: RoundingData,
  focus: RoundingFocus = 'methods',
) => {
  const m = data
  /** Labels print the real value, not the significand the line is drawn on. */
  const formatReal = (value: number): string => format(value * 2 ** m.exponent)
  const n = m.n
  // The last kept bit of each neighbor decides a tie. Carry-out (10.00…) also ends in 0.
  const lastBit = (value: number): number => Math.round(Math.abs(value) * 2 ** n) % 2
  const even = lastBit(m.lo) === 0 ? m.lo : m.hi
  const odd = even === m.lo ? m.hi : m.lo
  // A hair past the middle, toward the neighbor that lost the tie.
  const nudged = m.mid + (odd > m.mid ? 1 : -1) * 0.14 * (m.hi - m.lo)
  const keptEnd = n
  let digitCubes: Cube[] = []
  let digitCaption: SVGElement
  let resultCubes: Record<string, Cube> & { bits?: Cube[] } = {}
  const ball = { v: 0, h: ballRadius, op: 0, rot: 0, sc: 1 }
  let line: {
    ticks: {
      v: number
      g: SVGElement
      pillar: { l: SVGElement; r: SVGElement; t: SVGElement }
      text: SVGElement
      label: SVGElement
      role: string
      small: boolean
    }[]
    mid: { y0: number; line: SVGElement; label: SVGElement }
    dotGroup: SVGElement
    shadow: SVGElement
    body: SVGElement
    roll: SVGElement
    pill: SVGElement | null
    tag: SVGElement
    nudgeTag: SVGElement
    range: SVGElement
    midNote: SVGElement
    parity: SVGElement[]
  }
  let stepNote: SVGElement
  let tank: { g: SVGElement; l: SVGElement; r: SVGElement; t: SVGElement }

  const binaryMagnitude = (integer: number): string =>
    integer === 2 ** (n + 1)
      ? `10.${'0'.repeat(n)}`
      : `1.${(integer - 2 ** n).toString(2).padStart(n, '0')}`
  const powerText = m.exponent === 0 ? '' : ` × 2${superscript(m.exponent)}`
  const bitsText = (value: number): string =>
    `${value < 0 ? '− ' : '+ '}${binaryMagnitude(Math.round(Math.abs(value) * 2 ** n))}${powerText}`

  const poly = (points: number[][], fill: string, parent: Element): SVGElement =>
    create(
      'polygon',
      {
        points: points.map((pair) => pair.join(',')).join(' '),
        fill,
        stroke: palette.ink,
        'stroke-width': 1,
        'stroke-linejoin': 'round',
      },
      parent,
    )
  const plainSlab = (
    svg: Element,
    originX: number,
    originY: number,
    first: number,
    last: number,
    j: number,
  ): void => {
    const top = iso(originX, originY, first, -j)
    const right = iso(originX, originY, last, -j)
    const bottom = iso(originX, originY, last, j)
    const left = iso(originX, originY, first, j)
    const at = (p: Point, dy: number) => [p.x, p.y + dy]
    poly(
      [at(left, 0), at(bottom, 0), at(bottom, 6), at(left, 6)],
      shade(palette.slabSide, 0.95),
      svg,
    )
    poly(
      [at(bottom, 0), at(right, 0), at(right, 6), at(bottom, 6)],
      shade(palette.slabSide, 0.85),
      svg,
    )
    poly([at(top, 0), at(right, 0), at(bottom, 0), at(left, 0)], palette.slabTop, svg)
  }

  const buildDigits = (): void => {
    const svg = dom.digitsSvg
    svg.innerHTML = ''
    digitCubes = []
    const originX = 90
    const originY = 34
    slabRow(svg, originX, originY, 0, keptEnd)
    const ghost = create('g', { opacity: 0.55 }, svg)
    slabRow(ghost, originX, originY, keptEnd + 1, keptEnd + 5)
    for (let index = 0; index < n + 6; index += 1) {
      const lead = index === 0
      const kept = index >= 1 && index <= n
      digitCubes.push(
        makeCube(
          svg,
          iso(originX, originY, index, 0),
          lead ? palette.navy : kept ? palette.frac : palette.neutral,
          lead ? '1' : m.bits[index - 1],
          lead ? palette.navyText : kept ? palette.ink : palette.mute,
          !lead && !kept,
          places[index],
        ),
      )
    }
    const caption = create('g', { opacity: 0 }, svg)
    const keptSpot = iso(originX, originY, (n + 1) / 2, 0)
    const droppedSpot = iso(originX, originY, n + 3, 0)
    create(
      'text',
      {
        x: keptSpot.x,
        y: keptSpot.y - 44,
        'font-size': 10,
        'text-anchor': 'middle',
        fill: palette.fracText,
      },
      caption,
      `kept (${n} ${n === 1 ? 'digit' : 'digits'})`,
    )
    create(
      'text',
      {
        x: droppedSpot.x,
        y: droppedSpot.y - 44,
        'font-size': 10,
        'text-anchor': 'middle',
        fill: palette.mute,
      },
      caption,
      m.exact ? 'none dropped' : 'dropped',
    )
    if (m.endless) {
      const end = iso(originX, originY, n + 6.3, 0)
      create('text', { x: end.x, y: end.y + 4, 'font-size': 16, fill: palette.mute }, caption, '…')
    }
    digitCaption = caption
  }

  const buildResult = (): void => {
    const svg = dom.resultSvg
    svg.innerHTML = ''
    const originX = 70
    const originY = 30
    slabRow(svg, originX, originY, 0, n + 2)
    const cells: [string, string, string, string][] = [
      ['sign', palette.sign, '+', 'sign'],
      ['carry', palette.highlight, '', '2'],
      ['lead', palette.navy, '1', '1'],
    ]
    for (let index = 0; index < n; index += 1)
      cells.push([`b${index}`, palette.frac, '', places[index + 1]])
    resultCubes = {}
    cells.forEach(([name, color, text, sub], index) => {
      resultCubes[name] = makeCube(
        svg,
        iso(originX, originY, index, 0),
        color,
        text,
        name === 'lead' ? palette.navyText : palette.ink,
        false,
        sub,
      )
    })
    resultCubes.bits = Array.from({ length: n }, (_unused, index) => resultCubes[`b${index}`])
  }
  const resultTarget = (isRight: boolean) => {
    const integer = m.M + (isRight ? 1 : 0)
    if (integer === 2 ** (n + 1)) return { carry: '1', lead: '0', bits: '0'.repeat(n) }
    return { carry: '', lead: '1', bits: (integer - 2 ** n).toString(2).padStart(n, '0') }
  }
  const setResultInstant = (isRight: boolean): void => {
    const target = resultTarget(isRight)
    resultCubes.sign.t.textContent = m.sign > 0 ? '+' : '−'
    resultCubes.carry.t.textContent = target.carry
    resultCubes.lead.t.textContent = target.lead
    resultCubes.bits?.forEach((cube, index) => {
      cube.t.textContent = target.bits[index]
    })
    for (const cube of [
      resultCubes.sign,
      resultCubes.carry,
      resultCubes.lead,
      ...(resultCubes.bits ?? []),
    ]) {
      cube.sx = 1
      cube.sc = 1
      cube.op = 1
      applyCube(cube)
    }
    if (target.carry !== '1') {
      resultCubes.carry.op = 0
      applyCube(resultCubes.carry)
    }
  }
  const flipCube = (cube: Cube, text: string, delay: number): void => {
    animate(
      1,
      0,
      150,
      delay,
      'easeInQuad',
      (value) => {
        cube.sx = value
        applyCube(cube)
      },
      () => {
        cube.t.textContent = text
        animate(0, 1, 150, 0, 'easeOutQuad', (value) => {
          cube.sx = value
          applyCube(cube)
        })
      },
    )
  }
  const setResult = (isRight: boolean): void => {
    const target = resultTarget(isRight)
    const list: [Cube, string][] = [
      ...(resultCubes.bits ?? [])
        .map((cube, index): [Cube, string] => [cube, target.bits[index]])
        .reverse(),
      [resultCubes.lead, target.lead],
    ]
    let count = 0
    for (const [cube, text] of list)
      if (cube.t.textContent !== text) {
        flipCube(cube, text, count * 60)
        count += 1
      }
    const carry = resultCubes.carry
    const want = target.carry === '1'
    if (want && carry.op < 0.5) {
      carry.t.textContent = '1'
      carry.op = 0
      carry.y -= 28
      applyCube(carry)
      tweenCube(carry, { x: carry.x, y: carry.y + 28, op: 1 }, 500, count * 60, 'easeOutCubic')
    } else if (!want && carry.op > 0.5)
      tweenCube(carry, { x: carry.x, y: carry.y - 28, op: 0 }, 350, 0, 'easeInQuad')
  }

  const fillColor = (): string => (m.d < 0.5 - 1e-9 ? palette.navy : palette.highlight)
  const drawFill = (amount: number, color: string): void => {
    const length = amount * tankOrigin.length
    if (length < 0.02) {
      tank.g.setAttribute('opacity', '0')
      return
    }
    tank.g.setAttribute('opacity', '1')
    const half = 0.45
    const h = tankOrigin.height
    const t = iso(tankOrigin.x, tankOrigin.y, 0, -half)
    const r = iso(tankOrigin.x, tankOrigin.y, length, -half)
    const b = iso(tankOrigin.x, tankOrigin.y, length, half)
    const l = iso(tankOrigin.x, tankOrigin.y, 0, half)
    const points = (list: number[][]) => list.map((pair) => pair.join(',')).join(' ')
    tank.t.setAttribute(
      'points',
      points([
        [t.x, t.y - h],
        [r.x, r.y - h],
        [b.x, b.y - h],
        [l.x, l.y - h],
      ]),
    )
    tank.l.setAttribute(
      'points',
      points([
        [l.x, l.y - h],
        [b.x, b.y - h],
        [b.x, b.y],
        [l.x, l.y],
      ]),
    )
    tank.r.setAttribute(
      'points',
      points([
        [b.x, b.y - h],
        [r.x, r.y - h],
        [r.x, r.y],
        [b.x, b.y],
      ]),
    )
    tank.t.setAttribute('fill', color)
    tank.l.setAttribute('fill', shade(color, 0.82))
    tank.r.setAttribute('fill', shade(color, 0.66))
  }
  const barDone = (): void => {
    drawFill(m.d, fillColor())
    dom.barLabel(
      `dropped = ${trim(m.d)} step · ${m.d < 0.5 - 1e-9 ? 'below half' : m.d > 0.5 + 1e-9 ? 'above half' : 'exactly half · a tie!'}`,
    )
  }
  const buildTank = (): void => {
    const svg = dom.tankSvg
    svg.innerHTML = ''
    plainSlab(svg, tankOrigin.x, tankOrigin.y, -0.3, tankOrigin.length + 0.3, 0.6)
    const g = create('g', { opacity: 0 }, svg)
    tank = {
      g,
      l: poly(
        [
          [0, 0],
          [1, 1],
          [2, 0],
        ],
        palette.navy,
        g,
      ),
      r: poly(
        [
          [0, 0],
          [1, 1],
          [2, 0],
        ],
        palette.navy,
        g,
      ),
      t: poly(
        [
          [0, 0],
          [1, 1],
          [2, 0],
        ],
        palette.navy,
        g,
      ),
    }
    const a = iso(tankOrigin.x, tankOrigin.y, tankOrigin.length / 2, -0.6)
    const b = iso(tankOrigin.x, tankOrigin.y, tankOrigin.length / 2, 0.6)
    const frame = 16
    const stroke = { stroke: palette.ink, 'stroke-width': 2, 'stroke-linecap': 'round' }
    create('line', { x1: a.x, y1: a.y - frame, x2: b.x, y2: b.y - frame, ...stroke }, svg)
    create('line', { x1: a.x, y1: a.y - frame, x2: a.x, y2: a.y, ...stroke }, svg)
    create('line', { x1: b.x, y1: b.y - frame, x2: b.x, y2: b.y, ...stroke }, svg)
    for (const [at, label] of [
      [0, '0'],
      [tankOrigin.length / 2, 'half a step'],
      [tankOrigin.length, '1 step'],
    ] as const) {
      const start = iso(tankOrigin.x, tankOrigin.y, at, -0.7)
      const end = iso(tankOrigin.x, tankOrigin.y, at, -1.05)
      create(
        'line',
        { x1: start.x, y1: start.y, x2: end.x, y2: end.y, stroke: palette.mute, 'stroke-width': 1 },
        svg,
      )
      create(
        'text',
        { x: end.x + 3, y: end.y + 3, 'font-size': 10, fill: palette.mute },
        svg,
        label,
      )
    }
  }

  /**
   * Ticks sit at equal distances, one after another, even when the step size doubles at a power of
   * two. A purely linear scale squeezed L, M and R into a corner whenever the line crossed a power
   * of two, as in 0.5 … 8. A value between two ticks is placed proportionally between them.
   */
  const tickSpacing = lineOrigin.len / (m.ticks.length - 1)
  const indexOf = (value: number): number => {
    const last = m.ticks.length - 1
    if (value <= m.ticks[0]) return 0
    if (value >= m.ticks[last]) return last * tickSpacing
    const right = m.ticks.findIndex((tick) => tick >= value)
    const low = m.ticks[right - 1]
    const high = m.ticks[right]
    return (right - 1 + (value - low) / (high - low)) * tickSpacing
  }
  const position = (value: number): Point => iso(lineOrigin.x, lineOrigin.y, indexOf(value), 0)
  const setPillar = (
    pillar: { l: SVGElement; r: SVGElement; t: SVGElement },
    color: string,
    height: number,
  ): void => {
    pillar.l.setAttribute('points', `-6,${-height} 0,${3 - height} 0,3 -6,0`)
    pillar.r.setAttribute('points', `6,${-height} 0,${3 - height} 0,3 6,0`)
    pillar.t.setAttribute('points', `0,${-3 - height} 6,${-height} 0,${3 - height} -6,${-height}`)
    pillar.t.setAttribute('fill', color)
    pillar.l.setAttribute('fill', shade(color, 0.82))
    pillar.r.setAttribute('fill', shade(color, 0.66))
  }
  const applyBall = (): void => {
    const p = position(ball.v)
    line.dotGroup.setAttribute('transform', `translate(${p.x},${p.y - ball.h})`)
    line.dotGroup.setAttribute('opacity', String(ball.op))
    line.tag.setAttribute(
      'opacity',
      Math.abs(ball.v - m.sv) < 1e-9 && ball.h <= ballRadius + 1 ? '1' : '0',
    )
    line.shadow.setAttribute('cy', String(ball.h))
    line.shadow.setAttribute(
      'opacity',
      (0.22 * Math.max(0, Math.min(1, 1 - (ball.h - ballRadius) / 14))).toFixed(3),
    )
    line.body.setAttribute('transform', `scale(${ball.sc})`)
    line.roll.setAttribute('transform', `rotate(${ball.rot})`)
  }
  const buildLine = (): void => {
    const svg = dom.lineSvg
    svg.innerHTML = ''
    const defs = create('defs', {}, svg)
    const clip = create('clipPath', { id: 'ballclip' }, defs)
    create('circle', { cx: 0, cy: 0, r: ballRadius }, clip)
    plainSlab(svg, lineOrigin.x, lineOrigin.y, -0.6, lineOrigin.len + 0.6, 0.6)
    let lastLabelled: number | null = null
    line = {
      ticks: [],
      mid: null as never,
      dotGroup: null as never,
      shadow: null as never,
      body: null as never,
      roll: null as never,
      pill: null,
      tag: null as never,
      nudgeTag: null as never,
      range: null as never,
      midNote: null as never,
      parity: [],
    }
    for (const value of m.ticks) {
      const magnitude = Math.abs(value)
      const p0 = position(value)
      const g = create('g', { transform: `translate(${p0.x},${p0.y})`, opacity: 0 }, svg)
      create(
        'line',
        { x1: -11, y1: 6, x2: -19, y2: 10, stroke: palette.mute, 'stroke-width': 1 },
        g,
      )
      const text = create(
        'text',
        {
          x: -22,
          y: 15,
          'font-size': 10,
          'text-anchor': 'end',
          fill: palette.ink,
          'font-family': 'var(--font-mono)',
        },
        g,
        // Only the value: the bits of each neighbor are shown by the result blocks and the table.
        formatReal(value),
      )
      // Ticks that sit closer than about one and a half cells would print their labels on top of
      // each other. A label is kept for the neighbors L and R and for any tick far enough from the
      // last label that was kept; the others show only their pillar.
      const gap = lastLabelled === null ? 99 : Math.abs(indexOf(value) - indexOf(lastLabelled))
      const isNeighbor = Math.abs(value - m.lo) < 1e-9 || Math.abs(value - m.hi) < 1e-9
      if (isNeighbor || gap >= 1.7) lastLabelled = value
      else text.setAttribute('visibility', 'hidden')
      const pg = create('g', {}, g)
      const pillar = {
        l: poly(
          [
            [0, 0],
            [1, 1],
            [2, 0],
          ],
          palette.slabSide,
          pg,
        ),
        r: poly(
          [
            [0, 0],
            [1, 1],
            [2, 0],
          ],
          palette.slabSide,
          pg,
        ),
        t: poly(
          [
            [0, 0],
            [1, 1],
            [2, 0],
          ],
          palette.slabSide,
          pg,
        ),
      }
      setPillar(pillar, palette.slabSide, 12)
      const role = Math.abs(value - m.lo) < 1e-9 ? 'L' : Math.abs(value - m.hi) < 1e-9 ? 'R' : ''
      const label = create(
        'text',
        {
          x: 0,
          y: -44,
          'font-size': 13,
          'font-weight': 700,
          'text-anchor': 'middle',
          fill: palette.navy,
          opacity: 0,
        },
        g,
        // Only the letter sits on the pillar; the values are spelled out in the readout above the
        // line, because L, M and R stand too close together on the slab to carry numbers.
        role,
      )
      line.ticks.push({
        v: value,
        g,
        pillar,
        text,
        label,
        role,
        small: Math.abs(magnitude - m.Lm) < 1e-9,
      })
    }
    const pm = position(m.mid)
    line.mid = {
      y0: pm.y,
      line: create(
        'line',
        {
          x1: pm.x,
          y1: pm.y,
          x2: pm.x,
          y2: pm.y,
          stroke: palette.mute,
          'stroke-width': 1.5,
          'stroke-dasharray': '3 3',
        },
        svg,
      ),
      label: create(
        'text',
        {
          x: pm.x,
          y: pm.y - 38,
          'font-size': 12,
          'font-weight': 500,
          'text-anchor': 'middle',
          fill: palette.mute,
          opacity: 0,
        },
        svg,
        'M',
      ),
    }
    stepNote = create(
      'text',
      {
        x: lineOrigin.x - 70,
        y: lineOrigin.y + 127,
        'font-size': 11,
        fill: palette.mute,
        'font-family': 'var(--font-mono)',
        opacity: 0,
      },
      svg,
      `one step = ${trim(2 ** (m.exponent - n))}`,
    )
    // The readout states the neighbors, the value and the halfway point in order, in flat text
    // away from the slab, so nobody has to read numbers off the slanted line. It sits in the empty
    // corner under the line, clear of the floating action card at the top right.
    const readout = (dy: number, weight: number, fill: string, content: string): SVGElement =>
      create(
        'text',
        {
          x: lineOrigin.x - 70,
          y: lineOrigin.y + dy,
          'font-size': 12,
          'font-weight': weight,
          fill,
          'font-family': 'var(--font-mono)',
          opacity: 0,
        },
        svg,
        content,
      )
    line.range = readout(
      145,
      700,
      palette.navy,
      `L = ${formatReal(m.lo)}  ≤  ${formatReal(m.sv)}  ≤  R = ${formatReal(m.hi)}`,
    )
    line.midNote = readout(163, 500, palette.mute, `M = ${formatReal(m.mid)} is halfway`)
    // Only a tie draws the parity lines, so other values keep their compact layout.
    if (m.tie) {
      const binary = (value: number): string =>
        `${value < 0 ? '−' : ''}${binaryMagnitude(Math.round(Math.abs(value) * 2 ** n))}`
      line.parity = (
        [
          ['L', m.lo],
          ['R', m.hi],
        ] as const
      ).map(([name, value], index) => {
        const isEven = value === even
        return readout(
          185 + index * 18,
          isEven ? 700 : 500,
          isEven ? palette.fracText : palette.mute,
          `${name} = ${binary(value)}${powerText} ends in ${lastBit(value)} → ${isEven ? 'even ✓' : 'odd'}`,
        )
      })
    }
    const dotGroup = create('g', { opacity: 0 }, svg)
    line.shadow = create(
      'ellipse',
      { cx: 0, cy: ballRadius, rx: 9, ry: 4.5, fill: palette.ink, opacity: 0.2 },
      dotGroup,
    )
    line.body = create('g', {}, dotGroup)
    create('circle', { cx: 0, cy: 0, r: ballRadius, fill: palette.highlight }, line.body)
    const clipped = create('g', { 'clip-path': 'url(#ballclip)' }, line.body)
    line.roll = create('g', {}, clipped)
    create(
      'line',
      { x1: -10, y1: 0, x2: 10, y2: 0, stroke: palette.navy, 'stroke-width': 2.8 },
      line.roll,
    )
    create('circle', { cx: 3.5, cy: -4.5, r: 1.9, fill: palette.sign }, line.roll)
    create('circle', { cx: -3.5, cy: 4.5, r: 1.9, fill: palette.sign }, line.roll)
    create(
      'circle',
      { cx: 0, cy: 0, r: ballRadius, fill: 'none', stroke: palette.navy, 'stroke-width': 2 },
      line.body,
    )
    create('circle', { cx: -3, cy: -3, r: 2.2, fill: 'white', opacity: 0.55 }, line.body)
    // A short leader line ties the label to the ball, so it is clear which object is the value.
    // The tag names the exact value, so it shows only while the ball sits there; once the ball
    // rolls to a neighbor, the result pill takes over.
    line.tag = create('g', {}, dotGroup)
    create(
      'line',
      { x1: 8, y1: -8, x2: 38, y2: -24, stroke: palette.ink, 'stroke-width': 1.2 },
      line.tag,
    )
    create(
      'text',
      {
        x: 41,
        y: -21,
        'font-size': 12,
        'font-weight': 700,
        fill: palette.ink,
        'font-family': 'var(--font-mono)',
      },
      line.tag,
      `value = ${formatReal(m.sv)}`,
    )
    // The near-miss moves the ball off the real value, so it carries its own tag.
    line.nudgeTag = create('g', { opacity: 0 }, dotGroup)
    create(
      'line',
      { x1: 8, y1: -8, x2: 38, y2: -24, stroke: palette.ink, 'stroke-width': 1.2 },
      line.nudgeTag,
    )
    create(
      'text',
      {
        x: 41,
        y: -21,
        'font-size': 12,
        'font-weight': 700,
        fill: palette.ink,
        'font-family': 'var(--font-mono)',
      },
      line.nudgeTag,
      'a hair past half',
    )
    line.dotGroup = dotGroup
  }
  const tickAt = (value: number) => line.ticks.find((tick) => Math.abs(tick.v - value) < 1e-9)
  const pillText = (value: number, tie: boolean, nudge: boolean): string =>
    m.exact
      ? 'exact · fits ✓'
      : tie
        ? 'even wins ✓'
        : nudge
          ? 'nearer wins'
          : `result ${formatReal(value)}`
  const makePill = (value: number, text: string, opacity: number): SVGElement => {
    const p = position(value)
    const width = Math.max(84, Math.ceil(text.length * 7.5 + 18))
    const g = create('g', { opacity }, dom.lineSvg)
    create(
      'rect',
      { x: p.x - width / 2, y: p.y - 84, width, height: 20, rx: 10, fill: palette.navy },
      g,
    )
    create(
      'text',
      { x: p.x, y: p.y - 70, 'font-size': 11, 'text-anchor': 'middle', fill: palette.navyText },
      g,
      text,
    )
    return g
  }
  const fillRow = (method: Method): void => {
    const decision = m.decisions[method]
    dom.tableRow(method, [
      formatReal(decision.tv),
      bitsText(decision.tv),
      formatReal(decision.tv - m.sv),
    ])
  }

  const snap = (state: PanelState): void => {
    dom.panel('A', state.pA === 1)
    dom.panel('B', state.pB === 1)
    dom.panel('C', state.pC === 1)
    dom.panel('D', state.pD === 1)
    digitCubes.forEach((cube, index) => {
      const dropped = index >= n + 1
      cube.sx = 1
      cube.sc = 1
      const slot = iso(90, 34, index, 0)
      cube.x = slot.x
      if (state.digits === 0) {
        cube.op = 0
        cube.y = slot.y - 28
      } else if (state.digits === 1) {
        cube.op = 1
        cube.y = slot.y
      } else {
        cube.op = dropped ? 0.25 : 1
        cube.y = dropped ? slot.y + 26 : slot.y
      }
      applyCube(cube)
    })
    digitCaption.setAttribute('opacity', state.digits >= 1 ? '1' : '0')
    dom.tankWrap(state.bar === 1)
    if (state.bar) barDone()
    else {
      drawFill(0, palette.navy)
      dom.barLabel('')
    }
    for (const tick of line.ticks) {
      const isChosen = state.chosen !== null && Math.abs(tick.v - state.chosen) < 1e-9
      const neighbor = Math.abs(tick.v - m.lo) < 1e-9 || Math.abs(tick.v - m.hi) < 1e-9
      const revealed = tick.role !== '' && (state.lr >= 2 || (state.lr === 1 && tick.small))
      tick.g.setAttribute(
        'opacity',
        state.ticks
          ? !m.exact && state.chosen !== null && neighbor && !isChosen
            ? '0.5'
            : '1'
          : '0',
      )
      tick.label.setAttribute('opacity', revealed ? '1' : '0')
      const glows = state.parity === 1 && state.chosen === null && Math.abs(tick.v - even) < 1e-9
      setPillar(
        tick.pillar,
        isChosen
          ? palette.navy
          : glows
            ? palette.highlight
            : revealed
              ? palette.frac
              : palette.slabSide,
        isChosen ? pillarTop : revealed ? 20 : 12,
      )
      tick.text.setAttribute('font-weight', isChosen ? '700' : '400')
    }
    stepNote.setAttribute('opacity', state.ticks ? '1' : '0')
    line.mid.line.setAttribute('y2', String(state.mid ? line.mid.y0 - 34 : line.mid.y0))
    line.mid.label.setAttribute('opacity', state.mid ? '1' : '0')
    line.range.setAttribute('opacity', state.lr >= 2 ? '1' : '0')
    line.midNote.setAttribute('opacity', state.mid ? '1' : '0')
    for (const text of line.parity) text.setAttribute('opacity', state.parity ? '1' : '0')
    if (state.dot === 'off') {
      ball.op = 0
      ball.v = m.sv
      ball.h = ballRadius
    } else {
      ball.op = 1
      ball.v = state.dot === 'home' ? m.sv : (state.dotAt ?? m.sv)
      ball.h = state.chosen !== null ? ballTop : ballRadius
    }
    ball.sc = 1
    applyBall()
    line.nudgeTag.setAttribute('opacity', state.nudge && state.chosen === null ? '1' : '0')
    if (line.pill) {
      line.pill.remove()
      line.pill = null
    }
    if (state.chosen !== null)
      line.pill = makePill(state.chosen, pillText(state.chosen, state.tie, state.nudge === 1), 1)
    setResultInstant(state.res === true)
    for (const method of methods) {
      if (state.tbl.includes(method)) fillRow(method)
      else dom.tableRow(method, null)
    }
  }

  const anim = {
    digitsIn: () => {
      digitCubes.forEach((cube, index) => {
        cube.op = 0
        const slot = iso(90, 34, index, 0)
        cube.x = slot.x
        cube.y = slot.y - 28
        applyCube(cube)
        tweenCube(cube, { x: slot.x, y: slot.y, op: 1 }, 500, index * 45, 'easeOutCubic')
      })
      animate(0, 1, 400, 300, 'easeOutQuad', (value) =>
        digitCaption.setAttribute('opacity', String(value)),
      )
    },
    fall: () =>
      digitCubes.slice(n + 1).forEach((cube, k) => {
        tweenCube(cube, { x: cube.x, y: cube.y + 26, op: 0.25 }, 450, k * 25, 'easeInQuad')
      }),
    stepPulse: () => {
      const cube = digitCubes[n]
      animate(0, 1, 600, 300, 'easeInOutQuad', (value) => {
        cube.sc = 1 + 0.22 * Math.sin(Math.PI * value)
        applyCube(cube)
      })
    },
    ticks: () =>
      line.ticks.forEach((tick, index) => {
        tick.g.setAttribute('opacity', '0')
        later(
          () =>
            animate(0, 1, 350, 0, 'easeOutBack', (value) => {
              tick.g.setAttribute('opacity', String(Math.min(1, Math.max(0, value))))
              setPillar(tick.pillar, palette.slabSide, 12 * Math.max(value, 0))
            }),
          index * 45,
        )
      }),
    dotDrop: () => {
      ball.v = m.sv
      ball.h = 60
      ball.op = 0
      applyBall()
      animate(0, 1, 600, 0, 'easeOutBounce', (value) => {
        ball.h = 60 - (60 - ballRadius) * value
        ball.op = Math.min(1, value * 3)
        applyBall()
      })
    },
    lr: (which: 1 | 2) => {
      if (which === 2)
        animate(0, 1, 400, 0, 'easeOutQuad', (value) =>
          line.range.setAttribute('opacity', String(value)),
        )
      line.ticks.forEach((tick) => {
        if (tick.role && (which === 2 ? !tick.small : tick.small)) {
          animate(0, 1, 400, 0, 'easeOutBack', (value) => {
            tick.label.setAttribute('opacity', String(Math.min(1, Math.max(0, value))))
            setPillar(tick.pillar, palette.frac, 12 + 8 * Math.max(value, 0))
          })
        }
      })
    },
    mid: () =>
      animate(0, 1, 450, 0, 'easeOutQuad', (value) => {
        line.mid.line.setAttribute('y2', String(line.mid.y0 - 34 * value))
        line.mid.label.setAttribute('opacity', String(value))
        line.midNote.setAttribute('opacity', String(value))
      }),
    dotPulse: () =>
      animate(0, 1, 500, 0, 'easeInOutQuad', (value) => {
        ball.sc = 1 + 0.35 * Math.sin(Math.PI * value)
        applyBall()
      }),
    bar: () => {
      dom.tankWrap(true)
      animate(0, m.d, 800, 0, 'easeInOutCubic', (value) => drawFill(value, fillColor()), barDone)
    },
    pull: (decision: Decision, nudge = false) => {
      const from = nudge ? nudged : m.sv
      const to = decision.tv
      const direction = to >= from ? 1 : -1
      const distance = Math.abs(indexOf(to) - indexOf(from)) * 20.12
      const startRotation = ball.rot
      ball.h = ballRadius
      if (nudge) line.nudgeTag.setAttribute('opacity', '0')
      animate(
        0,
        1,
        Math.min(1100, 600 + distance * 6),
        0,
        'easeInOutCubic',
        (t) => {
          ball.v = from + (to - from) * t
          ball.rot = startRotation + direction * ((distance * t) / ballRadius) * 57.2958
          ball.h = ballRadius
          applyBall()
        },
        () => {
          animate(
            0,
            1,
            500,
            0,
            'easeInOutQuad',
            (t) => {
              ball.h = ballRadius + (ballTop - ballRadius) * t + 16 * Math.sin(Math.PI * t)
              applyBall()
            },
            () => {
              const tick = tickAt(decision.tv)
              if (tick) {
                setPillar(tick.pillar, palette.navy, pillarTop)
                tick.text.setAttribute('font-weight', '700')
              }
              if (!m.exact) {
                const other = tickAt(Math.abs(decision.tv - m.lo) < 1e-9 ? m.hi : m.lo)
                other?.g.setAttribute('opacity', '0.5')
              }
              const pill = makePill(decision.tv, pillText(decision.tv, decision.tie, nudge), 0)
              line.pill = pill
              animate(0, 1, 250, 0, 'easeOutBack', (value) =>
                pill.setAttribute('opacity', String(Math.min(1, Math.max(0, value)))),
              )
              // The near-miss is a what-if, so the real answer in the result blocks stays put.
              if (!nudge) setResult(decision.isR)
            },
          )
        },
      )
    },
    parity: () => {
      for (const [index, text] of line.parity.entries())
        animate(0, 1, 400, index * 450, 'easeOutQuad', (value) =>
          text.setAttribute('opacity', String(value)),
        )
      const tick = tickAt(even)
      if (tick)
        later(() => {
          animate(0, 1, 500, 0, 'easeInOutQuad', (value) =>
            setPillar(tick.pillar, palette.highlight, 20 + 6 * Math.sin(Math.PI * value)),
          )
        }, 900)
    },
    nudge: () => {
      // Clear the previous tie result before nudging the ball off the even pillar.
      if (line.pill) {
        line.pill.remove()
        line.pill = null
      }
      for (const text of line.parity) text.setAttribute('opacity', '0')
      for (const tick of line.ticks) {
        tick.g.setAttribute('opacity', '1')
        if (tick.role) {
          setPillar(tick.pillar, palette.frac, 20)
          tick.text.setAttribute('font-weight', '400')
        }
      }
      // The ball leaves the answer pillar and settles a hair past the middle, toward the odd side.
      rollTo(even, nudged)
      animate(0, 1, 300, 450, 'easeOutQuad', (value) =>
        line.nudgeTag.setAttribute('opacity', String(value)),
      )
    },
    table: () => {
      methods.forEach((method, index) => {
        later(() => fillRow(method), index * 350)
      })
      later(
        () => {
          const nearest = m.decisions.nearest.tv
          for (const method of ['chop', 'up', 'down'] as const) {
            if (Math.abs(m.decisions[method].tv - nearest) > 1e-9) {
              dom.tableRow(
                method,
                [
                  formatReal(m.decisions[method].tv),
                  bitsText(m.decisions[method].tv),
                  formatReal(m.decisions[method].tv - m.sv),
                ],
                true,
              )
              later(
                () =>
                  dom.tableRow(
                    method,
                    [
                      formatReal(m.decisions[method].tv),
                      bitsText(m.decisions[method].tv),
                      formatReal(m.decisions[method].tv - m.sv),
                    ],
                    false,
                  ),
                1400,
              )
            }
          }
        },
        4 * 350 + 200,
      )
    },
  }

  const reset = (): Partial<PanelState> => ({
    parity: 0,
    nudge: 0,
    dot: 'home',
    dotAt: null,
    chosen: null,
    tie: false,
    res: null,
    pC: 1,
    pA: 0,
    pB: 1,
    ticks: 1,
    lr: 2,
    mid: 1,
    pD: 0,
    tbl: [],
  })
  const pullPatch = (decision: Decision): Partial<PanelState> => ({
    dot: 'at',
    dotAt: decision.tv,
    chosen: decision.tv,
    tie: decision.tie,
    res: decision.isR,
  })
  const move = (patch: Partial<PanelState>, play: () => void, duration = 2600): RoundingMove => ({
    patch,
    anim: play,
    duration,
  })
  const methodStation = (name: string, method: Method): RoundingStation => ({
    name,
    moves: [
      move(reset(), anim.dotPulse),
      move(pullPatch(m.decisions[method]), () => anim.pull(m.decisions[method])),
    ],
  })
  const binaryStation: RoundingStation = {
    name: 'Binary',
    moves: [move({ pA: 1, digits: 1 }, anim.digitsIn), move({ digits: 2 }, anim.fall)],
  }
  const neighborsStation: RoundingStation = {
    name: 'Neighbors',
    moves: [
      move({ pB: 1, ticks: 1 }, () => {
        anim.ticks()
        anim.stepPulse()
      }),
      move({ dot: 'home' }, anim.dotDrop),
      move({ lr: 1 }, () => anim.lr(1)),
      move({ lr: 2 }, () => anim.lr(2)),
    ],
  }
  const middleStation: RoundingStation = {
    name: 'Middle',
    moves: [
      move({ mid: 1 }, anim.mid),
      move({}, anim.dotPulse),
      // A tie is the moment the ties lesson is about, so the full tank stays up a little longer.
      move({ pA: 1, digits: 2, bar: 1 }, anim.bar, m.tie ? 3600 : 2600),
    ],
  }
  const nearestStation: RoundingStation = {
    name: 'Nearest',
    moves: [
      move(reset(), anim.dotPulse),
      // On a tie, show why: the last kept bit of each neighbor, and which one is even.
      m.tie ? move({ parity: 1 }, anim.parity, 3200) : move({}, anim.dotPulse),
      move(pullPatch(m.decisions.nearest), () => anim.pull(m.decisions.nearest)),
    ],
  }
  const oddDecision: Decision = { tv: odd, isR: Math.abs(Math.abs(odd) - m.Rm) < 1e-9, tie: false }
  const nearMissStation: RoundingStation = {
    name: 'Near miss',
    moves: [
      move({ parity: 0, nudge: 1, dot: 'at', dotAt: nudged, chosen: null, tie: false }, anim.nudge),
      move({ dotAt: odd, chosen: odd, tie: false }, () => anim.pull(oddDecision, true)),
    ],
  }
  const exactStation: RoundingStation = {
    name: 'Exact',
    moves: [
      move({ pB: 1, ticks: 1 }, anim.ticks),
      move({ dot: 'home' }, anim.dotDrop),
      move({ pC: 1, ...pullPatch(m.decisions.nearest) }, () => anim.pull(m.decisions.nearest)),
    ],
  }
  const compareStation: RoundingStation = {
    name: 'Compare',
    moves: [
      move(
        { pA: 0, pB: 0, pC: 0, pD: 1, tbl: [...methods], chosen: null, tie: false },
        anim.table,
        3200,
      ),
    ],
  }
  // Must match the lesson steps in model/rounding.ts, one station per step.
  const stations: RoundingStation[] = m.exact
    ? focus === 'ties'
      ? [binaryStation, exactStation]
      : [binaryStation, exactStation, compareStation]
    : focus === 'ties'
      ? [
          binaryStation,
          neighborsStation,
          middleStation,
          nearestStation,
          ...(m.tie ? [nearMissStation] : []),
        ]
      : [
          binaryStation,
          neighborsStation,
          middleStation,
          methodStation('Chop', 'chop'),
          methodStation('Up', 'up'),
          methodStation('Down', 'down'),
          nearestStation,
          compareStation,
        ]
  const flat: { k: number; m: number }[] = []
  const states: PanelState[] = []
  let current = defaultState
  stations.forEach((station, k) => {
    station.moves.forEach((entry, index) => {
      current = { ...current, ...entry.patch } as PanelState
      flat.push({ k, m: index })
      states.push(current)
    })
  })
  const first = stations.map((_station, k) => flat.findIndex((entry) => entry.k === k))

  buildDigits()
  buildResult()
  buildLine()
  buildTank()
  dom.barLabel('')
  ball.v = m.sv

  const rollTo = (from: number, to: number): void => {
    const startRotation = ball.rot
    const direction = to >= from ? 1 : -1
    const distance = Math.abs(indexOf(to) - indexOf(from)) * 20.12
    ball.v = from
    ball.h = ballTop
    applyBall()
    animate(0, 1, 450, 0, 'easeInOutCubic', (t) => {
      ball.v = from + (to - from) * t
      ball.h = ballTop + (ballRadius - ballTop) * t
      ball.rot = startRotation + direction * ((distance * t) / ballRadius) * 57.2958
      applyBall()
    })
  }

  /** Forward by one move plays it; everything else draws the finished state. */
  const go = (position: number, previous: number, forcePlay = false): void => {
    stopAnimations()
    const where = flat[position]
    const state = states[position]
    const before = previous >= 0 ? states[previous] : defaultState
    if ((previous === position - 1 && previous >= 0) || forcePlay) {
      // A method station starts by clearing the last method's answer. Drawing that old answer first
      // and snapping back at the end confused people, so the reset is drawn at once and the ball
      // rolls back home from where the last method left it.
      const clearsAnswer = state.chosen === null && before.chosen !== null && state.dot === 'home'
      snap(clearsAnswer ? state : before)
      if (clearsAnswer && before.dotAt !== null) rollTo(before.dotAt, m.sv)
      for (const id of ['A', 'B', 'C', 'D'] as const) {
        const key = `p${id}` as 'pA'
        if (state[key] && !before[key])
          animate(0, 1, 300, 0, 'easeOutQuad', (value) => dom.panel(id, true, value))
        else if (!state[key] && before[key])
          animate(
            1,
            0,
            250,
            0,
            'linear',
            (value) => dom.panel(id, true, value),
            () => dom.panel(id, false),
          )
      }
      stations[where.k].moves[where.m].anim()
      later(() => snap(state), stations[where.k].moves[where.m].duration + 400)
    } else snap(state)
  }
  ball.rot = 0

  /**
   * Fits each drawing's viewBox to its real content. Every state is drawn once and the union of the
   * bounding boxes is used. The host must show all panels while this runs, because the browser
   * reports no box for a hidden element. The result pill floats above the pillars, so the line gets
   * extra room on top.
   */
  const fit = (margin: number): void => {
    const svgs = [dom.digitsSvg, dom.tankSvg, dom.lineSvg, dom.resultSvg]
    const bounds = svgs.map(() => ({
      minX: Number.POSITIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY,
    }))
    for (const svg of svgs) svg.removeAttribute('viewBox')
    for (const state of states) {
      snap(state)
      svgs.forEach((svg, index) => {
        const box = svg.getBBox()
        if (box.width === 0 && box.height === 0) return
        bounds[index].minX = Math.min(bounds[index].minX, box.x)
        bounds[index].minY = Math.min(bounds[index].minY, box.y)
        bounds[index].maxX = Math.max(bounds[index].maxX, box.x + box.width)
        bounds[index].maxY = Math.max(bounds[index].maxY, box.y + box.height)
      })
    }
    svgs.forEach((svg, index) => {
      const box = bounds[index]
      if (!Number.isFinite(box.minX)) return
      const top = svg === dom.lineSvg ? 74 : margin
      svg.setAttribute(
        'viewBox',
        `${box.minX - margin} ${box.minY - top} ${box.maxX - box.minX + margin * 2} ${box.maxY - box.minY + top + margin}`,
      )
    })
    snap(defaultState)
  }
  return { stations, flat, first, go, fit, stop: stopAnimations }
}
