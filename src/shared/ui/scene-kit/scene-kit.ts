import { cancelAllTweens, getAnimationSpeed, prefersReducedMotion, tween } from '../../lib/motion'

/**
 * Drawing and animation helpers for the station scenes. They follow the sample lesson's helpers:
 * isometric cubes and slabs on the shared 18 x 9 grid, pills, and tweened moves. Colors are the
 * app's design tokens, so the scene follows the theme.
 */
export const palette = {
  ink: 'var(--color-bit-stroke)',
  mute: 'var(--color-muted)',
  neutral: 'var(--color-card)',
  navy: 'var(--color-primary)',
  navyText: 'var(--color-on-primary)',
  highlight: 'var(--color-warn-fill)',
  highlightEdge: 'var(--color-primary)',
  ringAlternate: 'var(--color-sign-strong)',
  sign: 'var(--color-sign-fill)',
  exp: 'var(--color-exp-fill)',
  frac: 'var(--color-frac-fill)',
  pending: 'var(--color-primary-soft)',
  ghostEdge: 'var(--color-line-strong)',
  slabTop: 'var(--color-bg)',
  slabSide: 'var(--color-line)',
  slabEdge: 'var(--color-slab-stroke)',
  tag: 'var(--color-primary-soft)',
  tagEdge: 'var(--color-card-border)',
  signText: 'var(--color-sign-strong)',
  expText: 'var(--color-exp-strong)',
  fracText: 'var(--color-frac-strong)',
}

const svgNamespace = 'http://www.w3.org/2000/svg'

/**
 * The scene scales with its box, so a 10 unit label can end up smaller than 11 screen pixels. The
 * host measures the scale and sets this floor, in scene units, for every text that is drawn.
 */
let minimumTextUnits = 0
export const minimumScreenPixels = 11
export const setMinimumTextUnits = (units: number): void => {
  minimumTextUnits = units
}
export const textUnits = (authored: number): number => Math.max(authored, minimumTextUnits)
const pillPadding = 14
const fitPill = (label: SVGTextElement): void => {
  const background = label.previousElementSibling
  if (!background || typeof label.getComputedTextLength !== 'function') return
  const width = Math.max(
    Number(label.getAttribute('data-pill-width')),
    label.getComputedTextLength() + pillPadding,
  )
  background.setAttribute('x', String(Number(label.getAttribute('x')) - width / 2))
  background.setAttribute('width', String(width))
}
export const applyMinimumText = (root: Element): void => {
  for (const text of root.querySelectorAll('text')) {
    let authoredText = text.getAttribute('data-size')
    if (authoredText === null) {
      authoredText = text.getAttribute('font-size') ?? '12'
      text.setAttribute('data-size', authoredText)
    }
    const nextSize = String(Math.max(Number(authoredText), minimumTextUnits))
    if (text.getAttribute('font-size') !== nextSize) text.setAttribute('font-size', nextSize)
    if (text.hasAttribute('data-pill-width')) fitPill(text)
  }
}
export type Point = { x: number; y: number }
export type Cube = {
  g: SVGGElement
  t: SVGTextElement
  faces: SVGPolygonElement[]
  sub: SVGTextElement | null
  x: number
  y: number
  op: number
  sx: number
  sc: number
}

export const create = (
  tag: string,
  attributes: Record<string, string | number>,
  parent?: Element | null,
  text?: string,
): SVGElement => {
  const element = document.createElementNS(svgNamespace, tag)
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value))
  if (tag === 'text') {
    const authored = Number(attributes['font-size'] ?? 12)
    element.setAttribute('data-size', String(authored))
    element.setAttribute('font-size', String(Math.max(authored, minimumTextUnits)))
  }
  if (text !== undefined) element.textContent = text
  parent?.appendChild(element)
  return element
}

/**
 * All scene timings are multiplied by this factor. 1 is the sample's speed; a lower value plays
 * faster. The lesson pace was a little slow, so everything runs at about three quarters of it.
 */
const baseTimeScale = 0.72
/**
 * Some lessons pack more motion into each move than others. A lesson can set its own pace on top of
 * the user's speed slider: 0.5 plays that lesson twice as fast. The host resets it to 1 on leave.
 */
let lessonPace = 1
export const setLessonPace = (factor: number): void => {
  if (!Number.isFinite(factor) || factor <= 0)
    throw new RangeError('The lesson pace must be positive.')
  lessonPace = factor
}
export const currentTimeScale = (): number => (baseTimeScale * lessonPace) / getAnimationSpeed()
const reduced = (): boolean => prefersReducedMotion()
// Scales a duration by the lesson pace and speed setting; zero when reduced motion is on.
export const duration = (milliseconds: number): number =>
  reduced() ? 1 : Math.max(1, milliseconds)

const timers = new Set<ReturnType<typeof setTimeout>>()
export const later = (action: () => void, milliseconds: number): void => {
  const id = setTimeout(
    () => {
      timers.delete(id)
      action()
    },
    reduced() ? 0 : milliseconds * currentTimeScale(),
  )
  timers.add(id)
}
export const stopAnimations = (): void => {
  for (const id of timers) clearTimeout(id)
  timers.clear()
  cancelAllTweens()
}

const easingName = (name: string): string =>
  name === 'linear'
    ? 'linear'
    : name.replace(/^ease/, '').replace(/^./, (first) => first.toLowerCase())

export const animate = (
  from: number,
  to: number,
  milliseconds: number,
  delay: number,
  easing: string,
  update: (value: number) => void,
  done?: () => void,
): void => {
  const state = { v: from }
  tween(
    state,
    { v: [from, to] },
    {
      duration: duration(milliseconds * lessonPace),
      delay: reduced() ? 0 : delay * currentTimeScale(),
      easing: easingName(easing),
      onUpdate: () => update(state.v),
      onComplete: () => {
        update(to)
        done?.()
      },
    },
  )
}

// Converts grid coordinates (i, j) to a screen point on the isometric grid.
export const iso = (originX: number, originY: number, i: number, j: number): Point => ({
  x: originX + (i - j) * 18,
  y: originY + (i + j) * 9,
})

const shade = (color: string, factor: number): string =>
  `color-mix(in srgb, ${color}, black ${Math.round((1 - factor) * 100)}%)`

const polygon = (
  points: number[][],
  fill: string,
  stroke: string,
  parent: Element,
  width = 1,
  dash?: string,
): SVGPolygonElement => {
  const element = create(
    'polygon',
    {
      points: points.map((pair) => pair.join(',')).join(' '),
      fill,
      stroke,
      'stroke-width': width,
      'stroke-linejoin': 'round',
    },
    parent,
  ) as SVGPolygonElement
  if (dash) element.setAttribute('stroke-dasharray', dash)
  return element
}

/** Writes only what changed, because every attribute write makes the browser restyle the cube. */
export const applyCube = (cube: Cube): void => {
  const transform = `translate(${cube.x},${cube.y}) scale(${cube.sx * cube.sc},${cube.sc})`
  const opacity = String(cube.op)
  if (cube.g.getAttribute('transform') !== transform) cube.g.setAttribute('transform', transform)
  if (cube.g.getAttribute('opacity') !== opacity) cube.g.setAttribute('opacity', opacity)
}

export const setCubeColor = (cube: Cube, color: string, ghost: boolean): void => {
  const factors = [1, 0.82, 0.66]
  cube.faces.forEach((face, index) => {
    face.setAttribute('fill', shade(color, factors[index]))
    face.setAttribute('stroke', ghost ? palette.ghostEdge : palette.ink)
    if (ghost) face.setAttribute('stroke-dasharray', '3 2')
    else face.removeAttribute('stroke-dasharray')
  })
}

// Creates an isometric cube (three shaded faces and a label) as SVG elements.
export const makeCube = (
  parent: Element,
  slot: Point,
  color: string,
  text: string,
  textColor: string,
  ghost = false,
  sub?: string,
): Cube => {
  const g = create('g', { opacity: 0 }, parent) as SVGGElement
  const faces = [
    polygon(
      [
        [0, -18],
        [18, -9],
        [0, 0],
        [-18, -9],
      ],
      color,
      palette.ink,
      g,
    ),
    polygon(
      [
        [-18, -9],
        [0, 0],
        [0, 9],
        [-18, 0],
      ],
      color,
      palette.ink,
      g,
    ),
    polygon(
      [
        [18, -9],
        [0, 0],
        [0, 9],
        [18, 0],
      ],
      color,
      palette.ink,
      g,
    ),
  ]
  const label = create(
    'text',
    {
      x: 0,
      y: -5,
      'font-size': 11,
      'font-weight': 500,
      'text-anchor': 'middle',
      fill: textColor,
      'font-family': 'var(--font-mono)',
    },
    g,
    text,
  ) as SVGTextElement
  const cube: Cube = { g, t: label, faces, sub: null, x: slot.x, y: slot.y, op: 0, sx: 1, sc: 1 }
  if (sub) {
    cube.sub = create(
      'text',
      {
        x: 0,
        y: 25,
        'font-size': 9,
        'text-anchor': 'middle',
        fill: palette.mute,
        'font-family': 'var(--font-mono)',
      },
      g,
      sub,
    ) as SVGTextElement
  }
  setCubeColor(cube, color, ghost)
  applyCube(cube)
  return cube
}

export const showCube = (cube: Cube): Cube => {
  cube.op = 1
  applyCube(cube)
  return cube
}

// Animates a cube from its current place to another.
export const tweenCube = (
  cube: Cube,
  to: { x: number; y: number; op?: number },
  milliseconds: number,
  delay: number,
  easing: string,
  done?: () => void,
): void => {
  const startX = cube.x
  const startY = cube.y
  const startOpacity = cube.op
  animate(
    0,
    1,
    milliseconds,
    delay,
    easing,
    (value) => {
      cube.x = startX + (to.x - startX) * value
      cube.y = startY + (to.y - startY) * value
      cube.op = startOpacity + ((to.op ?? startOpacity) - startOpacity) * value
      applyCube(cube)
    },
    done,
  )
}

// Animates a cube along a curved path.
export const arc = (
  cube: Cube,
  to: Point,
  milliseconds: number,
  delay: number,
  lift: number,
  done?: () => void,
): void => {
  const startX = cube.x
  const startY = cube.y
  animate(
    0,
    1,
    milliseconds,
    delay,
    'easeInOutCubic',
    (value) => {
      cube.x = startX + (to.x - startX) * value
      cube.y = startY + (to.y - startY) * value - lift * Math.sin(Math.PI * value)
      applyCube(cube)
    },
    done,
  )
}

export const flip = (cube: Cube, text: string, delay: number, color?: string): void => {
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
      if (color) {
        setCubeColor(cube, color, false)
        cube.t.setAttribute('fill', palette.ink)
      }
      animate(0, 1, 150, 0, 'easeOutQuad', (value) => {
        cube.sx = value
        applyCube(cube)
      })
    },
  )
}

export const slabRow = (
  parent: Element,
  originX: number,
  originY: number,
  first: number,
  last: number,
  halfWidth = 0.6,
): void => {
  const top = iso(originX, originY, first - 0.6, -halfWidth)
  const right = iso(originX, originY, last + 0.6, -halfWidth)
  const bottom = iso(originX, originY, last + 0.6, halfWidth)
  const left = iso(originX, originY, first - 0.6, halfWidth)
  const thickness = 6
  const at = (point: Point, dy: number): number[] => [point.x, point.y + dy]
  polygon(
    [at(left, 0), at(bottom, 0), at(bottom, thickness), at(left, thickness)],
    shade(palette.slabSide, 0.95),
    palette.slabEdge,
    parent,
  )
  polygon(
    [at(bottom, 0), at(right, 0), at(right, thickness), at(bottom, thickness)],
    shade(palette.slabSide, 0.85),
    palette.slabEdge,
    parent,
  )
  polygon(
    [at(top, 0), at(right, 0), at(bottom, 0), at(left, 0)],
    palette.slabTop,
    palette.slabEdge,
    parent,
  )
  for (let index = first; index <= last; index += 1) {
    const center = iso(originX, originY, index, 0)
    polygon(
      [
        [center.x, center.y - 9],
        [center.x + 18, center.y],
        [center.x, center.y + 9],
        [center.x - 18, center.y],
      ],
      palette.neutral,
      palette.slabEdge,
      parent,
    )
  }
}

export const box = (
  parent: Element,
  centerX: number,
  centerY: number,
  halfA: number,
  halfB: number,
  height: number,
  color: string,
): SVGGElement => {
  const g = create('g', {}, parent) as SVGGElement
  const c1 = iso(centerX, centerY, -halfA, -halfB)
  const c2 = iso(centerX, centerY, halfA, -halfB)
  const c3 = iso(centerX, centerY, halfA, halfB)
  const c4 = iso(centerX, centerY, -halfA, halfB)
  polygon(
    [
      [c4.x, c4.y],
      [c3.x, c3.y],
      [c3.x, c3.y - height],
      [c4.x, c4.y - height],
    ],
    shade(color, 0.82),
    palette.ink,
    g,
  )
  polygon(
    [
      [c3.x, c3.y],
      [c2.x, c2.y],
      [c2.x, c2.y - height],
      [c3.x, c3.y - height],
    ],
    shade(color, 0.66),
    palette.ink,
    g,
  )
  polygon(
    [
      [c1.x, c1.y - height],
      [c2.x, c2.y - height],
      [c3.x, c3.y - height],
      [c4.x, c4.y - height],
    ],
    color,
    palette.ink,
    g,
  )
  return g
}

// Draws a rounded label.
export const pill = (
  parent: Element,
  centerX: number,
  centerY: number,
  width: number,
  text: string,
): { g: SVGGElement; t: SVGTextElement; write: (value: string) => void } => {
  const g = create('g', {}, parent) as SVGGElement
  create(
    'rect',
    {
      x: centerX - width / 2,
      y: centerY - 9,
      width,
      height: 18,
      rx: 9,
      fill: palette.tag,
      stroke: palette.tagEdge,
    },
    g,
  )
  const label = create(
    'text',
    {
      x: centerX,
      y: centerY + 4,
      'font-size': 10.5,
      'text-anchor': 'middle',
      fill: 'var(--color-ink)',
      'font-family': 'var(--font-mono)',
      'data-pill-width': width,
    },
    g,
    text,
  ) as SVGTextElement
  fitPill(label)
  const write = (value: string): void => {
    label.textContent = value
    fitPill(label)
  }
  return { g, t: label, write }
}

export const note = (
  parent: Element,
  x: number,
  y: number,
  text: string,
  anchor = 'middle',
): SVGElement =>
  create('text', { x, y, 'font-size': 10, 'text-anchor': anchor, fill: palette.mute }, parent, text)

export const intro = (group: Element, milliseconds: number, delay: number): void => {
  group.setAttribute('opacity', '0')
  animate(
    0,
    1,
    milliseconds,
    delay,
    'easeOutCubic',
    (value) => {
      group.setAttribute('opacity', String(value))
      group.setAttribute('transform', `translate(0,${-20 * (1 - value)})`)
    },
    () => group.removeAttribute('transform'),
  )
}

export const fadeIn = (group: Element, milliseconds: number, delay: number): void => {
  group.setAttribute('opacity', '0')
  animate(0, 1, milliseconds, delay, 'linear', (value) =>
    group.setAttribute('opacity', String(value)),
  )
}

export const fadeOut = (group: Element, milliseconds: number, delay: number): void => {
  animate(1, 0, milliseconds, delay, 'linear', (value) =>
    group.setAttribute('opacity', String(value)),
  )
}

const superscripts: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
}
// Writes a number as superscript digits for exponents.
export const sup = (value: number): string =>
  String(value)
    .split('')
    .map((character) => superscripts[character])
    .join('')
export const withMinus = (value: number): string => (value < 0 ? `−${-value}` : String(value))
export const signed = (value: number): string => (value < 0 ? `−${-value}` : `+${value}`)

/**
 * A label that lies on the top face of a box. The text is mapped onto the isometric floor plane
 * (its baseline follows the i axis, its height the j axis), so it reads as printed on the machine
 * instead of floating in front of it. `cx, cy` is the centre of the top face.
 */
export const topLabel = (
  parent: Element,
  cx: number,
  cy: number,
  text: string,
  color: string,
  size = 12,
): SVGElement =>
  create(
    'text',
    {
      x: 0,
      y: 0,
      transform: `matrix(0.894 0.447 -0.894 0.447 ${cx} ${cy})`,
      'font-size': size * 1.25,
      'font-weight': 700,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      fill: color,
      'font-family': 'var(--font-mono)',
    },
    parent,
    text,
  )

/**
 * A label printed on the front-left face of a box. Use it when something sits on top of the box
 * (like the sign lamp) and would cover a label on the top face. `cx, cy` is the box centre as given
 * to `box`, `halfB` its half depth and `height` its height.
 */
export const sideLabel = (
  parent: Element,
  cx: number,
  cy: number,
  halfB: number,
  height: number,
  text: string,
  color: string,
  size = 12,
): SVGElement => {
  const middle = iso(cx, cy, 0, halfB)
  return create(
    'text',
    {
      x: 0,
      y: 0,
      transform: `matrix(0.894 0.447 0 1 ${middle.x} ${middle.y - height / 2})`,
      'font-size': size,
      'font-weight': 700,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      fill: color,
      'font-family': 'var(--font-mono)',
    },
    parent,
    text,
  )
}
