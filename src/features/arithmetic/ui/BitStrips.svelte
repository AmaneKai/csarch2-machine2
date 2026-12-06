<script lang="ts">
// Draws a board of bit-strip rows (operands, carries, sum) as a grid, collapsing long runs of zeros.
import { onDestroy, untrack } from 'svelte'
import type { Board, StripRow } from '../../../shared/lib/lesson'
import { cancel, scaledDuration, timing, tween } from '../../../shared/lib/motion'
import { superscript } from '../../../shared/lib/text'
import {
  collapsePlan,
  layoutKey,
  layoutSlots,
  protectedColumnsOf,
  type Slot,
  zeroColumns,
} from '../model/bitstrips'

type Props = { board: Board }
const { board }: Props = $props()

const gapSlotSpan = 3.5

let wrapperWidth = $state(640)
let wrapperHeight = $state(240)

const isDesktop = $derived(wrapperWidth >= 500)
const minimumCell = $derived(isDesktop ? 18 : 16)
const rowNameWidth = $derived(isDesktop ? 76 : 62)
const exponentColumnWidth = $derived(isDesktop ? 62 : 52)
const labelWidth = $derived(rowNameWidth + exponentColumnWidth + 16)
const fontSize = $derived(isDesktop ? 13 : 12)

const availableGridWidth = $derived(Math.max(240, wrapperWidth - labelWidth - 16))
const targetMaximumSlots = $derived(Math.max(16, Math.floor(availableGridWidth / minimumCell)))

const slots = $derived.by(() => {
  const plan = collapsePlan(zeroColumns(board), protectedColumnsOf(board), {
    maximum: targetMaximumSlots,
    runLimit: 6,
  })
  return layoutSlots(board.columns, plan)
})

const slotWidths = $derived(slots.map((slot) => (slot.kind === 'gap' ? gapSlotSpan : 1)))
const starts = $derived.by(() => {
  let total = 0
  return slotWidths.map((width) => {
    const start = total
    total += width
    return start
  })
})
const totalSpan = $derived(slotWidths.reduce((total, width) => total + width, 0))
const unit = $derived(Math.max(minimumCell, Math.min(34, availableGridWidth / totalSpan)))
const key = $derived(layoutKey(slots))

const rowCount = $derived(board.rows.length + (board.result === null ? 0 : 1))
const carryOffset = $derived(board.carry !== null ? 1 : 0)
const totalRows = $derived(rowCount + carryOffset)
const rowHeight = $derived(
  Math.max(28, Math.min(44, Math.floor((wrapperHeight - 24) / Math.max(1, totalRows)))),
)
const topOffset = $derived(board.carry !== null ? rowHeight + 6 : 12)
const svgWidth = $derived(Math.max(wrapperWidth, labelWidth + totalSpan * unit + 14))
const height = $derived(topOffset + rowCount * rowHeight + 16)
const showDigits = $derived(unit >= 14)

const targetOf = (source: Board) => ({
  offsets: source.rows.map((row) => row.offset),
  exponents: source.rows.map((row) => row.exponent ?? 0),
  point: source.point,
  resultExponent: source.result?.exponent ?? 0,
  sweep: source.sweep,
})

const initial = untrack(() => targetOf(board))
let offsets = $state<number[]>(initial.offsets)
let exponents = $state<number[]>(initial.exponents)
let point = $state(initial.point)
let resultExponent = $state(initial.resultExponent)
let sweep = $state(initial.sweep)

const shiftMotion = {
  o0: initial.offsets[0] ?? 0,
  o1: initial.offsets[1] ?? 0,
  e0: initial.exponents[0] ?? 0,
  e1: initial.exponents[1] ?? 0,
}
const pointMotion = { point: initial.point, exponent: initial.resultExponent }
const sweepMotion = { sweep: initial.sweep }
let previousKey = untrack(() => key)
let previousRows = untrack(() => board.rows.length)

const snapTo = (target: ReturnType<typeof targetOf>): void => {
  cancel(shiftMotion)
  cancel(pointMotion)
  cancel(sweepMotion)
  offsets = target.offsets
  exponents = target.exponents
  point = target.point
  resultExponent = target.resultExponent
  sweep = target.sweep
  Object.assign(shiftMotion, {
    o0: target.offsets[0] ?? 0,
    o1: target.offsets[1] ?? 0,
    e0: target.exponents[0] ?? 0,
    e1: target.exponents[1] ?? 0,
  })
  Object.assign(pointMotion, { point: target.point, exponent: target.resultExponent })
  sweepMotion.sweep = target.sweep
}

const slideTo = (target: ReturnType<typeof targetOf>, columns: number): void => {
  const shiftDuration = scaledDuration(timing.stripShiftMilliseconds)
  const shifting =
    target.offsets.some((value, index) => value !== offsets[index]) ||
    target.exponents.some((value, index) => value !== exponents[index])
  if (shifting) {
    tween(
      shiftMotion,
      {
        o0: target.offsets[0] ?? 0,
        o1: target.offsets[1] ?? 0,
        e0: target.exponents[0] ?? 0,
        e1: target.exponents[1] ?? 0,
      },
      {
        duration: shiftDuration,
        easing: 'inOutCubic',
        onUpdate: () => {
          offsets = [shiftMotion.o0, shiftMotion.o1].slice(0, target.offsets.length)
          exponents = [shiftMotion.e0, shiftMotion.e1].slice(0, target.exponents.length)
        },
        onComplete: () => {
          offsets = target.offsets
          exponents = target.exponents
        },
      },
    )
  }
  if (target.point !== point || target.resultExponent !== resultExponent) {
    tween(
      pointMotion,
      { point: target.point, exponent: target.resultExponent },
      {
        duration: scaledDuration(timing.pointSlideMilliseconds),
        easing: 'inOutCubic',
        onUpdate: () => {
          point = pointMotion.point
          resultExponent = pointMotion.exponent
        },
        onComplete: () => {
          point = target.point
          resultExponent = target.resultExponent
        },
      },
    )
  }
  if (target.sweep !== sweep) {
    const forward = target.sweep > sweep
    tween(
      sweepMotion,
      { sweep: target.sweep },
      {
        duration: forward ? scaledDuration(columns * timing.sweepStaggerMilliseconds) : 0,
        easing: 'linear',
        onUpdate: () => {
          sweep = sweepMotion.sweep
        },
        onComplete: () => {
          sweep = target.sweep
        },
      },
    )
  }
}

$effect(() => {
  const target = targetOf(board)
  const columns = board.columns
  const sameLayout = key === previousKey && board.rows.length === previousRows
  previousKey = key
  previousRows = board.rows.length
  untrack(() => {
    if (!sameLayout || scaledDuration(1) === 0) snapTo(target)
    else slideTo(target, columns)
  })
})

onDestroy(() => {
  cancel(shiftMotion)
  cancel(pointMotion)
  cancel(sweepMotion)
})

const slotPosition = (targetSlots: Slot[], column: number): number | null => {
  const whole = Math.floor(column)
  const fraction = column - whole
  const index = targetSlots.findIndex((slot) => slot.kind === 'cell' && slot.column === whole)
  if (index === -1) return null
  return starts[index] + fraction
}

const xOf = (column: number): number | null => {
  const position = slotPosition(slots, column)
  return position === null ? null : labelWidth + position * unit
}

const rightEdgeOf = (column: number): number => {
  const whole = Math.floor(column)
  const fraction = column - whole
  const start = xOf(whole) ?? labelWidth
  return start + (1 + fraction) * unit
}

const rowY = (index: number): number => topOffset + index * rowHeight
const baseline = (y: number): number => y + rowHeight / 2 + fontSize * 0.35

const isDropped = (column: number): boolean => column >= board.windowStart + 24

const firstOneColumn = (row: StripRow): number => row.offset + Math.max(0, row.bits.indexOf('1'))

const processed = (column: number): boolean => column >= board.columns - sweep
const carryShown = (column: number): boolean => column >= board.columns - sweep - 1 && sweep > 0
const headColumn = $derived(
  sweep > 0 && sweep < board.columns ? board.columns - Math.ceil(sweep) : -1,
)

const exponentText = (value: number): string => `× 2${superscript(Math.round(value))}`

const describeRow = (row: StripRow): string =>
  `${row.sign}${row.label}${row.exponent === null ? '' : `, exponent ${Math.round(row.exponent)}`}, first bit in column ${row.offset + 1}`

const description = $derived.by(() => {
  const rows = board.rows.map(describeRow).join('; ')
  const result = board.result
    ? `. Result: ${sweep >= board.columns ? 'complete' : `${Math.round(sweep)} of ${board.columns} columns added`}, point after column ${Math.round(point) + 1}, exponent ${Math.round(resultExponent)}`
    : ''
  return `Bit strips, ${board.columns} columns wide. ${rows}${result}.`
})

const resultRowIndex = $derived(board.rows.length)
const gridPoint = $derived(board.gridPoint === undefined ? 1 : board.gridPoint)
</script>

<div
  class="strips-scroll w-full h-full flex items-center overflow-x-auto overflow-y-hidden"
  bind:clientWidth={wrapperWidth}
  bind:clientHeight={wrapperHeight}
>
  <svg
    viewBox="0 0 {svgWidth} {height}"
    width={svgWidth}
    {height}
    role="img"
    aria-label={description}
    style:--fs="{fontSize}px"
  >
    <title>{description}</title>

    {#if board.carry !== null}
      <text x="8" y={baseline(topOffset - rowHeight)} class="carry-label">
        {board.carry.label}
      </text>
      {#each slots as slot (slot.kind === 'cell' ? slot.column : `g${slot.start}`)}
        {#if slot.kind === 'cell' &&
          board.carry.digits[slot.column] === '1' &&
          carryShown(slot.column)}
          <text
            x={(xOf(slot.column) ?? 0) + unit / 2}
            y={baseline(topOffset - rowHeight)}
            class="carry"
            text-anchor="middle"
          >
            1
          </text>
        {/if}
      {/each}
    {/if}

    {#each [...board.rows, ...(board.result ? [board.result] : [])] as row, index (row.label)}
      {@const isResult = board.result !== null && index === resultRowIndex}
      {@const rowTop = rowY(index)}
      {@const animatedOffset = isResult ? row.offset : (offsets[index] ?? row.offset)}
      {@const animatedExponent =
        row.exponent === null
          ? null
          : isResult
            ? resultExponent
            : (exponents[index] ?? row.exponent)}
      <text x="8" y={baseline(rowTop)} class="row-label">
        {row.sign}{row.label}
      </text>
      {#if animatedExponent !== null}
        <text x={8 + rowNameWidth} y={baseline(rowTop)} class="exponent">
          {exponentText(animatedExponent)}
        </text>
      {/if}

      {#each slots as slot, slotIndex (slot.kind === 'cell' ? slot.column : `g${slot.start}`)}
        {#if slot.kind === 'cell'}
          <rect
            x={labelWidth + starts[slotIndex] * unit}
            y={rowTop + 2}
            width={unit - 1}
            height={rowHeight - 5}
            class="empty"
            class:dropped={isDropped(slot.column)}
          />
        {:else}
          <rect
            x={labelWidth + starts[slotIndex] * unit}
            y={rowTop + 2}
            width={gapSlotSpan * unit - 1}
            height={rowHeight - 5}
            class="gap"
          />
          {#if index === 0}
            <text
              x={labelWidth + starts[slotIndex] * unit + (gapSlotSpan * unit) / 2}
              y={baseline(rowTop)}
              class="gap-label"
              text-anchor="middle"
            >
              …{slot.length}…
              <title>{slot.length} zero columns</title>
            </text>
          {/if}
        {/if}
      {/each}

      {#each row.bits.split('') as bit, bitIndex (bitIndex)}
        {@const column = animatedOffset + bitIndex}
        {@const cellLeft = xOf(column)}
        {@const hidden = isResult && !processed(Math.round(column))}
        {@const lead = bit === '1' && bitIndex + row.offset === firstOneColumn(row)}
        {#if cellLeft !== null && !hidden}
          <g class="bit" class:dropped={isDropped(Math.round(column))}>
            <rect
              x={cellLeft}
              y={rowTop + 2}
              width={unit - 1}
              height={rowHeight - 5}
              class={lead ? 'lead' : bit === '1' ? 'one' : 'zero'}
            />
            {#if showDigits}
              <text
                x={cellLeft + unit / 2 - 0.5}
                y={baseline(rowTop)}
                class="digit"
                class:on-lead={lead}
                text-anchor="middle"
              >
                {bit}
              </text>
            {/if}
          </g>
        {/if}
      {/each}

      {#if headColumn >= 0 && xOf(headColumn) !== null}
        <rect
          x={xOf(headColumn) ?? 0}
          y={rowTop + 1}
          width={unit - 1}
          height={rowHeight - 3}
          class="head"
        />
      {/if}
    {/each}

    {#if board.result !== null}
      <line
        x1="8"
        x2={svgWidth - 8}
        y1={rowY(resultRowIndex) - 1}
        y2={rowY(resultRowIndex) - 1}
        class="rule"
      />
      <polygon
        points="{rightEdgeOf(point) - 4},{rowY(resultRowIndex) + rowHeight + 1} {rightEdgeOf(
          point,
        ) + 4},{rowY(resultRowIndex) + rowHeight + 1} {rightEdgeOf(point)},{rowY(resultRowIndex) +
          rowHeight -
          4}"
        class="point"
      />
    {/if}
    {#if gridPoint !== null && board.rows.length > 0}
      <line
        x1={rightEdgeOf(gridPoint)}
        x2={rightEdgeOf(gridPoint)}
        y1={topOffset - 2}
        y2={topOffset + board.rows.length * rowHeight}
        class="grid-point"
      />
    {/if}
  </svg>
</div>

<style>
svg {
  flex: none;
  display: block;
}
text {
  font-family: var(--font-mono);
  font-size: var(--fs);
  fill: var(--color-ink);
}
.row-label {
  font-weight: 700;
}
.exponent {
  font-size: var(--fs);
  fill: var(--color-muted);
}
.carry-label {
  font-family: var(--font-sans);
  font-size: var(--fs);
  fill: var(--color-muted);
}
.gap-label {
  font-family: var(--font-sans);
  font-size: var(--fs);
  fill: var(--color-muted);
}
.carry {
  font-size: var(--fs);
  font-weight: 700;
  fill: var(--color-sign-strong);
}
.empty {
  fill: none;
  stroke: var(--color-line);
  stroke-width: 1;
}
.empty.dropped,
.bit.dropped rect {
  stroke-dasharray: 2 2;
}
.gap {
  fill: var(--color-bg);
  stroke: var(--color-line-strong);
  stroke-dasharray: 1 2;
}
.zero {
  fill: var(--color-bg);
  stroke: var(--color-line-strong);
}
.one {
  fill: var(--color-frac-fill);
  stroke: var(--color-frac-strong);
}
.lead {
  fill: var(--color-primary);
  stroke: var(--color-primary);
}
.digit {
  font-size: var(--fs);
  fill: var(--color-ink);
  pointer-events: none;
}
.digit.on-lead {
  fill: var(--color-on-primary);
}
.head {
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 2;
}
.rule {
  stroke: var(--color-primary);
  stroke-width: 1.5;
}
.point {
  fill: var(--color-primary-soft);
  stroke: var(--color-primary);
}
.grid-point {
  stroke: var(--color-line-strong);
  stroke-dasharray: 2 3;
}
</style>
