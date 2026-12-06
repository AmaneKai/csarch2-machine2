<script lang="ts">
// Number line showing the two neighbors, the midpoint and where the value falls between them.
import { onDestroy, untrack } from 'svelte'
import type { RoundingMode } from '../../../entities/ieee754'
import { cancel, scaledDuration, timing, tween } from '../../../shared/lib/motion'
import { dotPosition, layoutTicks, type Tick } from '../model/numberline'

type Props = {
  ticks: Tick[]
  value: number
  valueLabel: string
  midpoint: number | null
  marks: 'none' | 'toward-zero' | 'both'
  selected: 'L' | 'R' | null
  mode: RoundingMode | null
}
const { ticks, value, valueLabel, midpoint, marks, selected, mode }: Props = $props()

let wrapperWidth = $state(640)
let wrapperHeight = $state(185)

const svgWidth = $derived(Math.max(320, wrapperWidth))
const svgHeight = $derived(Math.max(176, Math.min(236, wrapperHeight - 28)))
const axisY = $derived(Math.round(svgHeight * 0.52))
const lineStart = $derived(svgWidth < 460 ? 34 : 48)
const lineEnd = $derived(svgWidth - lineStart)

const tickPositions = $derived(layoutTicks(ticks, lineStart, lineEnd))
const restX = $derived(dotPosition(value, ticks, lineStart, lineEnd))
const middleX = $derived(
  midpoint === null ? null : dotPosition(midpoint, ticks, lineStart, lineEnd),
)
const towardZero = $derived(value < 0 ? 'R' : 'L')

const selectedIndex = $derived(
  selected === null
    ? -1
    : ticks.findIndex((tick) => tick.role === selected || tick.role === 'both'),
)
const targetX = $derived(selectedIndex >= 0 ? tickPositions[selectedIndex] : restX)
const isTie = $derived(
  mode === 'nearest' && midpoint !== null && Math.abs(value - midpoint) < 1e-9 && selected !== null,
)

const markedLabel = (tick: Tick): string | null => {
  if (marks === 'none' || tick.role === null) return null
  if (tick.role === 'both') return '='
  if (marks === 'toward-zero' && tick.role !== towardZero) return null
  return tick.role
}

const isNeighbor = (tick: Tick): boolean =>
  tick.role === 'L' || tick.role === 'R' || tick.role === 'both'

const visibleByGap = (minGap: number, alwaysShow: (index: number) => boolean): Set<number> => {
  const shown = new Set<number>()
  ticks.forEach((_, index) => {
    if (alwaysShow(index)) shown.add(index)
  })
  ticks.forEach((_, index) => {
    if (shown.has(index)) return
    const tickX = tickPositions[index]
    const tooClose = Array.from(shown).some(
      (other) => Math.abs(tickPositions[other] - tickX) < minGap,
    )
    if (!tooClose) shown.add(index)
  })
  return shown
}

const leftNeighborIndex = $derived(
  ticks.findIndex((tick) => tick.role === 'L' || tick.role === 'both'),
)
const rightNeighborIndex = $derived(ticks.findIndex((tick) => tick.role === 'R'))
const neighborGap = $derived(
  leftNeighborIndex >= 0 && rightNeighborIndex >= 0
    ? Math.abs(tickPositions[rightNeighborIndex] - tickPositions[leftNeighborIndex])
    : 999,
)

const decimalGap = $derived(Math.max(58, ...ticks.map((tick) => tick.valueLabel.length * 8 + 14)))
const bitsGap = $derived(Math.max(66, ...ticks.map((tick) => tick.bitsLabel.length * 8 + 14)))

const isKey = (index: number): boolean => index === selectedIndex || ticks[index].role !== null
const decimalShown = $derived(
  visibleByGap(decimalGap, (index) => {
    if (index === selectedIndex) return true
    if (neighborGap < decimalGap && index !== leftNeighborIndex && isNeighbor(ticks[index])) {
      return false
    }
    return isKey(index)
  }),
)
const bitsShown = $derived(
  visibleByGap(bitsGap, (index) => {
    if (index === selectedIndex) return true
    if (neighborGap < bitsGap && index !== leftNeighborIndex && isNeighbor(ticks[index])) {
      return false
    }
    return isKey(index)
  }),
)

const showBits = (index: number): boolean => bitsShown.has(index)
const showDecimal = (index: number): boolean => decimalShown.has(index)

const markPositionOf = (index: number, mark: string): number => {
  if (neighborGap >= 24) return tickPositions[index]
  if (mark === 'L') return tickPositions[index] - 7
  if (mark === 'R') return tickPositions[index] + 7
  return tickPositions[index]
}

const middleLabelY = $derived(axisY - 34)
const exactLabelText = $derived(`exact ${valueLabel}`)

const chosenText = $derived(
  selectedIndex >= 0
    ? ` The value is pulled to ${selected}, which is ${ticks[selectedIndex].valueLabel}${mode ? ` by ${mode}` : ''}.`
    : '',
)
const description = $derived(
  `Number line with ${ticks.length} representable numbers around ${valueLabel}.${chosenText}`,
)

let dotX = $state(untrack(() => targetX))
let pulse = $state(1)
const clampedDotLabelX = $derived(
  Math.max(lineStart + 36, Math.min(svgWidth - lineStart - 36, dotX)),
)
const dotMotion = { x: untrack(() => targetX) }
const pulseMotion = { scale: 1 }

const settleDot = (target: number): void => {
  cancel(dotMotion)
  cancel(pulseMotion)
  dotMotion.x = target
  dotX = target
  pulse = 1
}

const runPulse = (): void => {
  const half = scaledDuration(timing.tickPulseMilliseconds) / 2
  if (half === 0) return
  pulseMotion.scale = 1
  tween(
    pulseMotion,
    { scale: 1.35 },
    {
      duration: half,
      easing: 'outQuad',
      onUpdate: () => {
        pulse = pulseMotion.scale
      },
      onComplete: () => {
        tween(
          pulseMotion,
          { scale: 1 },
          {
            duration: half,
            easing: 'inQuad',
            onUpdate: () => {
              pulse = pulseMotion.scale
            },
            onComplete: () => {
              pulse = 1
            },
          },
        )
      },
    },
  )
}

const moveDot = (target: number, arrives: boolean): void => {
  const duration = scaledDuration(timing.dotPullMilliseconds)
  if (duration === 0) {
    settleDot(target)
    return
  }
  cancel(pulseMotion)
  pulse = 1
  tween(
    dotMotion,
    { x: target },
    {
      duration,
      easing: 'inOutCubic',
      onUpdate: () => {
        dotX = dotMotion.x
      },
      onComplete: () => {
        dotX = target
        if (arrives) runPulse()
      },
    },
  )
}

$effect(() => {
  const target = targetX
  const arrives = selectedIndex >= 0
  untrack(() => moveDot(target, arrives))
})

onDestroy(() => {
  cancel(dotMotion)
  cancel(pulseMotion)
})
</script>

<div
  class="w-full h-full flex flex-col items-center justify-center gap-1"
  bind:clientWidth={wrapperWidth}
  bind:clientHeight={wrapperHeight}
>
  <svg
    viewBox="0 0 {svgWidth} {svgHeight}"
    width={svgWidth}
    height={svgHeight}
    role="img"
    aria-label={description}
  >
    <title>{description}</title>
    <line
      x1={Math.max(12, lineStart - 16)}
      y1={axisY}
      x2={Math.min(svgWidth - 12, lineEnd + 16)}
      y2={axisY}
      class="axis"
    />

    {#each ticks as tick, index (tick.bits)}
      {@const chosen = index === selectedIndex}
      {@const dimmed = selectedIndex >= 0 && isNeighbor(tick) && !chosen}
      {@const mark = markedLabel(tick)}
      <g>
        <g
          transform="translate({tickPositions[index]} {axisY}) scale({chosen ? pulse : 1})"
          class:chosen
        >
          <line y1="-9" y2="9" class="tick" class:muted-stroke={dimmed} />
        </g>
        {#if mark !== null}
          <text
            x={markPositionOf(index, mark)}
            y={axisY - 14}
            class="mark"
            class:chosen
            class:muted-text={dimmed}
            text-anchor="middle"
          >
            {mark}
          </text>
        {/if}
        {#if showDecimal(index)}
          <text
            x={tickPositions[index]}
            y={axisY + 22}
            class="decimal"
            class:chosen
            class:muted-text={dimmed}
            text-anchor="middle"
          >
            {tick.valueLabel}
          </text>
        {/if}
        {#if showBits(index)}
          <text
            x={tickPositions[index]}
            y={axisY + 37}
            class="bits"
            class:chosen
            text-anchor="middle"
          >
            {tick.bitsLabel}
          </text>
        {/if}
      </g>
    {/each}

    {#if middleX !== null}
      <line x1={middleX} y1={middleLabelY + 4} x2={middleX} y2={axisY + 10} class="mid-line" />
      <text x={middleX} y={middleLabelY} class="mark middle-label" text-anchor="middle">M</text>
    {/if}

    <line x1={dotX} y1={axisY - 9} x2={dotX} y2="36" class="leader" />
    <circle cx={dotX} cy={axisY} r="6.5" class="dot" />
    <text x={clampedDotLabelX} y="30" class="value" text-anchor="middle">{exactLabelText}</text>
    {#if selected !== null && mode !== null}
      <text x={clampedDotLabelX} y="15" class="mode" text-anchor="middle">{mode}</text>
    {/if}

    {#if selectedIndex >= 0}
      {@const chosenTick = ticks[selectedIndex]}
      {@const pillText = isTie ? 'even wins ✓' : `result ${chosenTick.valueLabel}`}
      {@const pillWidth = Math.max(98, pillText.length * 8.2 + 20)}
      {@const pillX = Math.max(
        pillWidth / 2 + 8,
        Math.min(svgWidth - pillWidth / 2 - 8, tickPositions[selectedIndex]),
      )}
      {@const pillY = axisY + 46}
      <g class="result-pill">
        <rect
          x={pillX - pillWidth / 2}
          y={pillY}
          width={pillWidth}
          height="22"
          rx="11"
          class="pill-bg"
        />
        <text x={pillX} y={pillY + 15} text-anchor="middle" class="pill-text">{pillText}</text>
      </g>
    {/if}
  </svg>
  <p class="m-0 text-xs text-muted text-center">
    L and R = neighbors · M = middle · below each tick = value &amp; bits
  </p>
</div>

<style>
svg {
  flex: 1;
  min-height: 0;
  max-width: 100%;
  display: block;
}
.axis {
  stroke: var(--color-line-strong);
  stroke-width: 2.5;
  stroke-linecap: round;
}
.tick {
  stroke: var(--color-muted);
  stroke-width: 2;
  stroke-linecap: round;
}
.tick.muted-stroke {
  stroke: var(--color-line-strong);
}
.chosen .tick {
  stroke: var(--color-ink);
  stroke-width: 3.5;
}
.mark {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 800;
  fill: var(--color-ink);
}
.middle-label {
  fill: var(--color-ink-2);
}
.mid-line {
  stroke: var(--color-muted);
  stroke-width: 1.5;
  stroke-dasharray: 3 3;
}
.decimal {
  font-family: var(--font-mono);
  font-size: 12px;
  fill: var(--color-ink);
}
.bits {
  font-family: var(--font-mono);
  font-size: 12px;
  fill: var(--color-muted);
}
.muted-text {
  fill: var(--color-muted);
}
.chosen {
  fill: var(--color-ink);
  font-weight: 700;
}
.leader {
  stroke: var(--color-primary);
  stroke-width: 1.5;
  stroke-dasharray: 2 2;
}
.dot {
  fill: var(--color-warn-fill);
  stroke: var(--color-ink);
  stroke-width: 2;
}
.value {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 700;
  fill: var(--color-ink);
}
.mode {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 700;
  fill: var(--color-primary);
}
.pill-bg {
  fill: var(--color-ink);
}
.pill-text {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  fill: var(--color-card);
}
</style>
