<script lang="ts">
import { setContext, type Snippet, tick } from 'svelte'
import type { AssetRow } from '../../model/stations/asset-rows'
import { collapseDigits } from '../../model/stations/collapse-digits'

type Props = {
  rows: [AssetRow, AssetRow, AssetRow]
  /** The machine of the current station draws into the free area above the rows. */
  machine?: Snippet
  description: string
}
const { rows, machine, description }: Props = $props()

import { CubeCell as AssetCell } from '../../../../shared/ui/machine'

let svg: SVGSVGElement | undefined = $state()
let rowsGroup: SVGGElement | undefined = $state()
let floorUnits = $state(0)
let viewBox = $state('0 0 400 372')
setContext('textFloor', () => floorUnits)
const minimumScreenPixels = 11

/**
 * The drawing is fitted to its real content: the three rows, plus the area where the machine of a
 * station is drawn above them. Labels never drop below 11 screen pixels, so the floor in scene units
 * follows the measured scale.
 */
const margin = 8
const machineArea = { left: 8, top: 40, right: 392, bottom: 190 }
const fit = (): void => {
  if (!svg || !rowsGroup) return
  const box = rowsGroup.getBBox()
  const left = Math.min(box.x, machineArea.left) - margin
  const top = Math.min(box.y, machineArea.top) - margin
  const right = Math.max(box.x + box.width, machineArea.right) + margin
  const bottom = Math.max(box.y + box.height, machineArea.bottom) + margin
  viewBox = `${left} ${top} ${right - left} ${bottom - top}`
  const scale = Math.min(svg.clientWidth / (right - left), svg.clientHeight / (bottom - top))
  if (Number.isFinite(scale) && scale > 0) floorUnits = minimumScreenPixels / scale
}
$effect(() => {
  rows
  floorUnits
  void tick().then(fit)
})
$effect(() => {
  if (!svg) return
  const observer = new ResizeObserver(fit)
  observer.observe(svg)
  fit()
  return () => observer.disconnect()
})

const originX = 150
const originY = 205
const rowOffsets = [0, 2.2, 4.4]
const maximumSignificandCells = 11
const slabThickness = 6

const cellAt = (row: number, column: number) => ({
  x: originX + (column - rowOffsets[row]) * 18,
  y: originY + (column + rowOffsets[row]) * 9,
})

const slab = (row: number, columns: number): string => {
  const corner = (column: number, side: number) => {
    const point = {
      x: originX + (column - rowOffsets[row] - side) * 18,
      y: originY + (column + rowOffsets[row] - side) * 9,
    }
    return `${point.x},${point.y}`
  }
  void corner
  const first = cellAt(row, -0.6)
  const last = cellAt(row, columns - 0.4)
  const half = 5.4
  return [
    `${first.x + half},${first.y - half * 0.5}`,
    `${last.x + half},${last.y - half * 0.5}`,
    `${last.x - half},${last.y + half * 0.5}`,
    `${first.x - half},${first.y + half * 0.5}`,
  ].join(' ')
}

const significandCells = $derived(
  rows.map((row) =>
    row.significand ? collapseDigits(row.significand, maximumSignificandCells) : [],
  ),
)
const columnCount = (row: number): number => 2 + significandCells[row].length
const fractionStart = (row: number): number => {
  const text = rows[row].significand ?? ''
  return text.indexOf('.')
}
</script>

<svg
  {viewBox}
  preserveAspectRatio="xMidYMid meet"
  bind:this={svg}
  role="img"
  aria-label={description}
  class="w-full h-full"
  data-testid="main-asset"
>
  <defs>
    <marker
      id="asset-arrow"
      viewBox="0 0 8 8"
      refX="6"
      refY="4"
      markerWidth="6"
      markerHeight="6"
      orient="auto"
    >
      <path d="M0 0 L8 4 L0 8 Z" fill="var(--color-primary)" />
    </marker>
  </defs>
  {#if machine}
    <g data-testid="machine-slot">{@render machine()}</g>
  {/if}
  <g bind:this={rowsGroup}>
    {#each rows as row, rowIndex (row.label)}
      {@const label = cellAt(rowIndex, 0)}
      <g data-row={row.label}>
        <polygon
          points={slab(rowIndex, columnCount(rowIndex))}
          fill="var(--color-bg)"
          stroke="var(--color-slab-stroke)"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <text
          x={label.x - 28}
          y={label.y - 2}
          text-anchor="end"
          font-size={Math.max(12, floorUnits)}
          font-weight="700"
          fill="var(--color-ink)"
        >
          {row.label}
        </text>
        {#if row.sign}
          <AssetCell
            x={cellAt(rowIndex, 0).x}
            y={cellAt(rowIndex, 0).y}
            fill="var(--color-sign-fill)"
            text={row.sign}
            size={12}
          />
        {/if}
        {#if row.exponent !== null}
          <AssetCell
            x={cellAt(rowIndex, 1).x}
            y={cellAt(rowIndex, 1).y}
            fill="var(--color-exp-fill)"
            text={String(row.exponent)}
            size={row.exponent < -99 ? 9 : 11}
            title="exponent {row.exponent}"
          />
        {/if}
        {#each significandCells[rowIndex] as cell, cellIndex (cellIndex)}
          {@const spot = cellAt(rowIndex, 2 + cellIndex)}
          {#if cell.kind === 'point'}
            <AssetCell x={spot.x} y={spot.y} fill="var(--color-warn-fill)" text="." size={16} />
          {:else if cell.kind === 'group'}
            <AssetCell
              x={spot.x}
              y={spot.y}
              fill="var(--color-frac-fill)"
              text={cell.mixed ? `…${cell.count}` : `${cell.digit}×${cell.count}`}
              size={10}
              ghost
              title={cell.full}
            />
          {:else}
            {@const beforePoint =
              fractionStart(rowIndex) === -1 ||
              cellIndex < significandCells[rowIndex].findIndex((entry) => entry.kind === 'point')}
            <AssetCell
              x={spot.x}
              y={spot.y}
              fill={beforePoint ? 'var(--color-card)' : 'var(--color-frac-fill)'}
              text={cell.digit}
            />
          {/if}
        {/each}
      </g>
    {/each}
  </g>
</svg>
