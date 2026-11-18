<script lang="ts">
import { untrack } from 'svelte'
import { flip } from 'svelte/animate'
import { cubicOut } from 'svelte/easing'
import { fly, scale } from 'svelte/transition'
import {
  counterText,
  type Move,
  type Step,
  type TapeRef,
  trayDigits,
} from '../../../shared/lib/lesson'
import { prefersReducedMotion } from '../../../shared/lib/motion'

type Props = {
  step: Step
  move: Move
  moveIndex: number
}
const { step, move, moveIndex }: Props = $props()

type RowItem = Extract<Move['items'][number], { kind: 'row' }>

const motionMs = (duration: number): number => (prefersReducedMotion() ? 0 : duration)

const findLastRow = (items: Move['items']): RowItem | undefined => {
  for (let idx = items.length - 1; idx >= 0; idx -= 1) {
    const item = items[idx]
    if (item.kind === 'row') return item
  }
  return undefined
}

const supers: Record<string, number> = {
  '⁻': -1,
  '⁰': 0,
  '¹': 1,
  '²': 2,
  '³': 3,
  '⁴': 4,
  '⁵': 5,
  '⁶': 6,
  '⁷': 7,
  '⁸': 8,
  '⁹': 9,
}

const parseSuperscriptNumber = (raw: string): number => {
  const negative = raw.startsWith('⁻')
  const body = negative ? raw.slice(1) : raw
  const value = body.split('').reduce((total, ch) => total * 10 + (supers[ch] ?? 0), 0)
  return negative ? -value : value
}

const wholePlaceLabel = (power: number): string => (power <= 6 ? String(2 ** power) : `2^${power}`)

const fracPlaceLabel = (place: number): string => (place <= 4 ? `1/${2 ** place}` : `2^-${place}`)

const findLastTape = (kind: 'halving' | 'doubling'): { ref: TapeRef; text: string } | null => {
  for (let idx = moveIndex; idx >= 0; idx -= 1) {
    const items = step.moves[idx]?.items ?? []
    for (let itemIdx = items.length - 1; itemIdx >= 0; itemIdx -= 1) {
      const item = items[itemIdx]
      if (item.kind === 'row' && item.tape && item.tape.tape.kind === kind) {
        return { ref: item.tape, text: item.text }
      }
    }
  }
  return null
}

const rowTextsThroughMove = $derived(
  step.moves
    .slice(0, moveIndex + 1)
    .flatMap((entry) =>
      entry.items.filter((item): item is RowItem => item.kind === 'row').map((item) => item.text),
    ),
)

const describeTapeMove = (tapeRef: TapeRef, fallbackTitle: string) => {
  const { tape, index, gap } = tapeRef
  const activeCounter = counterText(tape, index + 1)
  if (gap !== undefined) {
    return {
      freshSide: null as 'whole' | 'fraction' | null,
      droppingDigit: null as string | null,
      operationTitle: fallbackTitle,
      activeCounter,
    }
  }
  const row = tape.rows[index]
  return {
    freshSide: tape.kind === 'halving' ? ('whole' as const) : ('fraction' as const),
    droppingDigit: row.digit,
    operationTitle: `${row.cells[0]} ${row.cells[1]} = ${row.cells[2]}`,
    activeCounter,
  }
}

const toBinaryState = $derived.by(() => {
  const lastHalving = findLastTape('halving')
  const lastDoubling = findLastTape('doubling')
  const currentRow = findLastRow(move.items)
  const fallbackTitle = currentRow?.text ?? move.caption

  let wholeBits = lastHalving ? trayDigits(lastHalving.ref.tape, lastHalving.ref.index + 1) : []
  if (rowTextsThroughMove.some((text) => text === 'whole part = 0, so its binary is 0')) {
    wholeBits = ['0']
  }
  const fractionBits = lastDoubling
    ? trayDigits(lastDoubling.ref.tape, lastDoubling.ref.index + 1)
    : []

  if (currentRow?.tape) {
    return {
      wholeBits,
      fractionBits,
      hasFraction: fractionBits.length > 0 || Boolean(lastDoubling),
      ...describeTapeMove(currentRow.tape, fallbackTitle),
    }
  }

  if (currentRow?.result) {
    const parts = currentRow.text.includes('.') ? currentRow.text.split('.') : [currentRow.text, '']
    return {
      wholeBits: parts[0].split(''),
      fractionBits: parts[1] ? parts[1].split('') : [],
      hasFraction: parts[1] !== '',
      operationTitle: `${currentRow.text}₂`,
      activeCounter: 'Binary parts combined',
      freshSide: null,
      droppingDigit: null,
    }
  }

  return {
    wholeBits,
    fractionBits,
    hasFraction: fractionBits.length > 0 || Boolean(lastDoubling),
    operationTitle: fallbackTitle,
    activeCounter: '',
    freshSide: null,
    droppingDigit: null,
  }
})

type TrackToken =
  | { kind: 'digit'; digit: string; originalIndex: number }
  | { kind: 'ellipsis'; skippedCount: number }

type NormalizeSnapshot = {
  tokens: TrackToken[]
  pointGap: number
  exponent: number
  displayFormula: string
  isGap: boolean
  gapText: string
  directionLabel: string
  isComplete: boolean
  leadingZeroCutoff: number
}

const parseNormalizeRowText = (raw: string): { binary: string; exponent: number } => {
  const match = /^([01.]+)(?:\s*×\s*2([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?/.exec(raw.trim())
  return {
    binary: match?.[1] ?? '1.0',
    exponent: match?.[2] ? parseSuperscriptNumber(match[2]) : 0,
  }
}

const mapGapToDisplay = (rawGap: number, totalDigits: number): number => {
  if (totalDigits <= 12) return Math.max(0, Math.min(totalDigits, rawGap))
  if (rawGap <= 5) return Math.max(0, rawGap)
  if (rawGap >= totalDigits - 5) return 6 + (rawGap - (totalDigits - 5))
  return 5.5
}

const mapIndexToDisplay = (originalIdx: number, totalDigits: number): number => {
  if (totalDigits <= 12) return originalIdx
  if (originalIdx < 5) return originalIdx
  if (originalIdx >= totalDigits - 5) return 6 + (originalIdx - (totalDigits - 5))
  return -1
}

const buildTrackTokens = (digits: string[]): TrackToken[] => {
  if (digits.length <= 12) {
    return digits.map((digit, originalIndex) => ({ kind: 'digit', digit, originalIndex }))
  }
  return [
    ...digits.slice(0, 5).map((digit, originalIndex) => ({
      kind: 'digit' as const,
      digit,
      originalIndex,
    })),
    { kind: 'ellipsis' as const, skippedCount: digits.length - 10 },
    ...digits.slice(-5).map((digit, offset) => ({
      kind: 'digit' as const,
      digit,
      originalIndex: digits.length - 5 + offset,
    })),
  ]
}

const readNormalizeProgress = (
  moves: Step['moves'],
  currentMoveIndex: number,
  fallbackText: string,
  fallbackFinal: boolean,
): { latestText: string; isFinal: boolean; gapText: string } => {
  let gapText = ''
  for (let idx = currentMoveIndex; idx >= 0; idx -= 1) {
    const row = findLastRow(moves[idx]?.items ?? [])
    if (!row) continue
    if (idx === currentMoveIndex && row.muted && row.text.includes('places')) {
      gapText = row.text
      continue
    }
    return { latestText: row.text, isFinal: Boolean(row.result), gapText }
  }
  return { latestText: fallbackText, isFinal: fallbackFinal, gapText }
}

const normalizeState = $derived.by((): NormalizeSnapshot => {
  const initialRow = step.moves[0]?.items ? findLastRow(step.moves[0].items) : undefined
  const initialParsed = parseNormalizeRowText(initialRow?.text ?? '1.0')
  const startDotPos = initialParsed.binary.indexOf('.')
  const baseDigits = initialParsed.binary.replace('.', '').split('')
  const startPointGap = startDotPos === -1 ? baseDigits.length : startDotPos

  const { latestText, isFinal, gapText } = readNormalizeProgress(
    step.moves,
    moveIndex,
    initialRow?.text ?? '1.0',
    Boolean(initialRow?.result),
  )

  const { exponent } = parseNormalizeRowText(latestText)
  const rawPointGap = startPointGap - exponent
  const pointGap = mapGapToDisplay(rawPointGap, baseDigits.length)
  const tokens = buildTrackTokens(baseDigits)

  const firstOneOriginal = baseDigits.indexOf('1')
  const leadingZeroCutoff =
    exponent < 0 && firstOneOriginal > 0
      ? mapIndexToDisplay(Math.min(firstOneOriginal, rawPointGap), baseDigits.length)
      : 0

  const directionLabel =
    exponent > 0
      ? 'Point slides left (+1 exponent per place)'
      : exponent < 0
        ? 'Point slides right (−1 exponent per place)'
        : 'Starting binary form'

  return {
    tokens,
    pointGap,
    exponent,
    displayFormula: latestText.trim(),
    isGap: gapText !== '',
    gapText,
    directionLabel,
    isComplete: isFinal,
    leadingZeroCutoff,
  }
})

let trayWidth = $state(600)
let trayHeight = $state(160)
let trackWidth = $state(600)
let previousGap = $state<number | null>(null)
let lastGapTrack = untrack(() => normalizeState.pointGap)

$effect.pre(() => {
  if (step.name !== 'Normalize') {
    previousGap = null
    lastGapTrack = normalizeState.pointGap
    return
  }
  const current = normalizeState.pointGap
  if (current !== lastGapTrack) {
    previousGap = lastGapTrack
    lastGapTrack = current
  } else if (moveIndex === 0) {
    previousGap = null
  }
})

const trayTileSize = $derived.by(() => {
  const totalBits =
    toBinaryState.wholeBits.length +
    toBinaryState.fractionBits.length +
    (toBinaryState.hasFraction ? 0.6 : 0)
  const heightCap = Math.max(28, trayHeight - 64)
  if (totalBits <= 0) return Math.min(48, heightCap)
  const available = Math.max(240, trayWidth - 40)
  const perTile = available / totalBits - 10
  return Math.max(28, Math.min(54, heightCap, Math.floor(perTile)))
})

const trackMetrics = $derived.by(() => {
  const count = Math.max(1, normalizeState.tokens.length)
  const available = Math.max(220, trackWidth - 32)
  const maxStride = trackWidth >= 680 ? 88 : 66
  const stride = Math.min(maxStride, available / (count + 0.45))
  const gapWidth = Math.max(10, Math.min(24, Math.round(stride * 0.28)))
  const tileWidth = Math.max(20, Math.floor(stride - gapWidth))
  const tileHeight = Math.round(Math.min(64, Math.max(40, tileWidth * 0.94)))
  const arcHeight = tileWidth >= 46 ? 34 : 26
  const stepWidth = tileWidth + gapWidth
  const stripWidth = gapWidth + count * stepWidth
  const centerOfGap = (gap: number): number => gapWidth / 2 + gap * stepWidth
  return {
    tileWidth,
    tileHeight,
    arcHeight,
    gapWidth,
    stepWidth,
    stripWidth,
    centerOfGap,
  }
})

const hopArc = $derived.by(() => {
  if (previousGap === null || previousGap === normalizeState.pointGap) return null
  const fromX = trackMetrics.centerOfGap(previousGap)
  const toX = trackMetrics.centerOfGap(normalizeState.pointGap)
  const midX = (fromX + toX) / 2
  const span = Math.abs(toX - fromX)
  const baseY = trackMetrics.arcHeight - 2
  const peakY = Math.max(4, baseY - Math.min(trackMetrics.arcHeight - 6, span * 0.34))
  return {
    fromX,
    toX,
    baseY,
    path: `M ${fromX} ${baseY} Q ${midX} ${peakY} ${toX} ${baseY}`,
    crossedIndex:
      Math.abs(normalizeState.pointGap - previousGap) === 1
        ? Math.min(previousGap, normalizeState.pointGap)
        : -1,
  }
})
</script>

{#if step.name === 'To binary'}
  {@const state = toBinaryState}
  <div class="w-full h-full flex-1 min-h-0 flex flex-col justify-between gap-2.5 py-0.5">
    <div
      class="shrink-0 flex items-center justify-between gap-3 flex-wrap px-3.5 py-2.5 rounded-control border border-line bg-card"
    >
      <div class="flex flex-col gap-0.5 min-w-0">
        <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">
          CURRENT STEP
        </span>
        <span class="text-base sm:text-lg font-extrabold text-ink font-mono break-words">
          {state.operationTitle}
        </span>
      </div>
      {#if state.droppingDigit !== null}
        {#key `${moveIndex}-${state.droppingDigit}`}
          <div
            class="drop-badge inline-flex items-center gap-2.5 px-3 py-1.5 rounded-control border-[1.5px] border-action-border bg-primary-soft text-ink text-xs font-extrabold"
          >
            <span>bit drops ↓</span>
            <span
              class="inline-grid place-items-center w-8 h-8 rounded-[6px] bg-primary text-on-primary text-base font-extrabold font-mono"
            >
              {state.droppingDigit}
            </span>
          </div>
        {/key}
      {:else if state.activeCounter !== ''}
        <span
          class="px-2.5 py-1 rounded-control border border-line bg-bg text-xs font-bold text-ink-2"
        >
          {state.activeCounter}
        </span>
      {/if}
    </div>

    <div
      class="flex-1 min-h-0 flex flex-col justify-between gap-1.5 px-3.5 py-2.5 rounded-card border-[1.5px] border-card-border bg-card shadow-card"
      data-testid="scene-bits-tray"
      bind:clientWidth={trayWidth}
      bind:clientHeight={trayHeight}
    >
      <div class="shrink-0 flex items-center justify-between gap-2 flex-wrap">
        <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">
          bits so far
        </span>
        <div class="flex items-center gap-3 text-xs font-semibold text-ink-2">
          {#if state.wholeBits.length > 0}
            <span class="inline-flex items-center gap-1.5">
              <span class="legend-chip whole"></span>
              whole
            </span>
          {/if}
          {#if state.hasFraction}
            <span class="inline-flex items-center gap-1.5">
              <span class="legend-chip frac"></span>
              fraction
            </span>
          {/if}
          {#if state.activeCounter !== '' && state.activeCounter !== 'Binary parts combined'}
            <span class="text-xs font-bold text-muted">{state.activeCounter}</span>
          {/if}
        </div>
      </div>

      <div class="flex-1 min-h-0 flex items-center justify-center flex-wrap gap-2 py-0.5 font-mono">
        {#if state.wholeBits.length === 0 && !state.hasFraction}
          <span class="text-sm text-muted italic">Waiting for first remainder bit…</span>
        {:else}
          {#each state.wholeBits as digit, position (`w-${state.wholeBits.length - 1 - position}`)}
            {@const isFresh = state.freshSide === 'whole' && position === 0}
            {@const power = state.wholeBits.length - 1 - position}
            <div
              animate:flip={{ duration: motionMs(240), easing: cubicOut }}
              in:fly={{ y: -28, opacity: 0.75, duration: motionMs(280), easing: cubicOut }}
              class="flex flex-col items-center gap-0.5"
            >
              <span
                class="bit-tile inline-grid place-items-center rounded-[7px] border-[1.5px] font-extrabold"
                class:fresh={isFresh}
                class:whole={!isFresh}
                style:width="{trayTileSize}px"
                style:height="{trayTileSize}px"
                style:font-size="{trayTileSize >= 44 ? 20 : 16}px"
              >
                {digit}
              </span>
              <span class="text-xs font-bold leading-tight text-muted"
                >{wholePlaceLabel(power)}</span
              >
            </div>
          {/each}

          {#if state.hasFraction}
            <div class="flex flex-col items-center gap-0.5 self-start">
              <span
                class="inline-grid place-items-center w-6 font-extrabold text-2xl text-primary"
                style:height="{trayTileSize}px"
              >
                .
              </span>
              <span class="text-xs leading-tight text-muted">pt</span>
            </div>
            {#each state.fractionBits as digit, position (`f-${position}`)}
              {@const isFresh =
                state.freshSide === 'fraction' && position === state.fractionBits.length - 1}
              <div
                animate:flip={{ duration: motionMs(240), easing: cubicOut }}
                in:fly={{ y: -28, opacity: 0.75, duration: motionMs(280), easing: cubicOut }}
                class="flex flex-col items-center gap-0.5"
              >
                <span
                  class="bit-tile inline-grid place-items-center rounded-[7px] border-[1.5px] font-extrabold"
                  class:fresh={isFresh}
                  class:frac={!isFresh}
                  style:width="{trayTileSize}px"
                  style:height="{trayTileSize}px"
                  style:font-size="{trayTileSize >= 44 ? 20 : 16}px"
                >
                  {digit}
                </span>
                <span class="text-xs font-bold leading-tight text-muted"
                  >{fracPlaceLabel(position + 1)}</span
                >
              </div>
            {/each}
          {/if}
        {/if}
      </div>
    </div>
  </div>
{:else if step.name === 'Normalize'}
  {@const norm = normalizeState}
  <div
    class="w-full h-full flex-1 min-h-0 flex flex-col justify-between gap-2.5 py-0.5"
    data-testid="scene-normalize"
  >
    <div class="shrink-0 flex items-center justify-between gap-3 flex-wrap">
      <span class="text-xs sm:text-sm font-bold text-ink-2">
        {norm.isGap ? norm.gapText : norm.directionLabel}
      </span>
      {#key norm.exponent}
        <div
          in:scale={{ start: 0.9, duration: motionMs(200), easing: cubicOut }}
          class="inline-flex items-center gap-2 px-3 py-1.5 rounded-control border-[1.5px] border-action-border bg-exp-fill text-ink"
          data-testid="scene-exponent-counter"
        >
          <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-ink-2"
            >EXPONENT</span
          >
          <span class="text-base font-extrabold font-mono text-ink">
            {norm.exponent >= 0 ? `+${norm.exponent}` : norm.exponent}
          </span>
          <span class="text-xs font-bold text-ink-2 font-mono"> (× 2^{norm.exponent}) </span>
        </div>
      {/key}
    </div>

    <div
      class="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 px-3 py-3 rounded-card border-[1.5px] border-card-border bg-card shadow-card font-mono overflow-hidden"
      bind:clientWidth={trackWidth}
    >
      <div
        class="relative select-none"
        style:width="{trackMetrics.stripWidth}px"
        style:height="{trackMetrics.arcHeight + trackMetrics.tileHeight + 22}px"
      >
        <svg
          class="absolute inset-x-0 top-0 pointer-events-none overflow-visible"
          width={trackMetrics.stripWidth}
          height={trackMetrics.arcHeight}
          viewBox="0 0 {trackMetrics.stripWidth} {trackMetrics.arcHeight}"
          aria-hidden="true"
        >
          {#if hopArc}
            {#key `${previousGap}-${norm.pointGap}-${moveIndex}`}
              <path
                d={hopArc.path}
                fill="none"
                stroke="var(--color-primary)"
                stroke-width="2.6"
                stroke-linecap="round"
                class="hop-arc-path"
              />
              <circle cx={hopArc.toX} cy={hopArc.baseY} r="3.5" fill="var(--color-primary)" />
            {/key}
          {/if}
        </svg>

        <div
          class="absolute left-0 flex items-center"
          style:top="{trackMetrics.arcHeight}px"
          style:padding-left="{trackMetrics.gapWidth}px"
          style:gap="{trackMetrics.gapWidth}px"
        >
          {#each norm.tokens as token, index (`t-${index}`)}
            {#if token.kind === 'ellipsis'}
              <span
                class="inline-grid place-items-center rounded-[7px] border border-dashed border-line-strong text-sm font-bold text-muted"
                style:width="{trackMetrics.tileWidth}px"
                style:height="{trackMetrics.tileHeight}px"
                title="{token.skippedCount} digits omitted"
              >
                …
              </span>
            {:else}
              {@const isCrossed = hopArc?.crossedIndex === index}
              {@const isLeadingOne =
                norm.isComplete &&
                token.digit === '1' &&
                Math.abs(norm.pointGap - (index + 1)) < 0.01}
              {@const isPastLeadingZero = token.digit === '0' && index < norm.leadingZeroCutoff}
              <span
                class="norm-digit inline-grid place-items-center rounded-[7px] border-[1.5px] font-extrabold"
                class:crossed={isCrossed}
                class:leading-one={isLeadingOne}
                class:past-zero={isPastLeadingZero}
                style:width="{trackMetrics.tileWidth}px"
                style:height="{trackMetrics.tileHeight}px"
                style:font-size="{trackMetrics.tileWidth >= 52
                  ? 24
                  : trackMetrics.tileWidth >= 38
                    ? 20
                    : 16}px"
              >
                {token.digit}
              </span>
            {/if}
          {/each}
        </div>

        <div
          class="point-slider absolute left-0 pointer-events-none flex flex-col items-center"
          style:top="{trackMetrics.arcHeight - 6}px"
          style:transform="translateX({trackMetrics.centerOfGap(norm.pointGap)}px) translateX(-50%)"
        >
          <span
            class="point-stem w-[2.5px] bg-primary rounded-full"
            style:height="{trackMetrics.tileHeight + 14}px"
          ></span>
          <span
            class="point-badge -mt-[15px] inline-grid place-items-center rounded-[6px] bg-primary text-on-primary font-extrabold shadow-card"
            style:width="{trackMetrics.tileWidth >= 48 ? 26 : 22}px"
            style:height="{trackMetrics.tileWidth >= 48 ? 26 : 22}px"
            style:font-size="{trackMetrics.tileWidth >= 48 ? 20 : 16}px"
            title="binary point"
          >
            .
          </span>
        </div>
      </div>

      <div class="text-base sm:text-lg font-extrabold font-mono text-ink pt-1">
        {norm.displayFormula}
      </div>
    </div>
  </div>
{/if}

<style>
.bit-tile.whole {
  background: var(--color-exp-fill);
  border-color: var(--color-card-border);
  color: var(--color-ink);
}
.bit-tile.frac {
  background: var(--color-frac-fill);
  border-color: var(--color-card-border);
  color: var(--color-ink);
}
.legend-chip {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  border: 1px solid var(--color-card-border);
}
.legend-chip.whole {
  background: var(--color-exp-fill);
}
.legend-chip.frac {
  background: var(--color-frac-fill);
}
.bit-tile.fresh {
  background: var(--color-warn-fill);
  border-color: var(--color-action-border);
  color: var(--color-ink);
  animation: digit-drop 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.drop-badge {
  animation: digit-drop 260ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.norm-digit {
  background: var(--color-bg);
  border-color: var(--color-line-strong);
  color: var(--color-ink);
  transition:
    background-color 220ms ease,
    border-color 220ms ease,
    opacity 220ms ease,
    transform 220ms ease;
}
.norm-digit.crossed {
  background: var(--color-warn-fill);
  border-color: var(--color-action-border);
  transform: translateY(-3px);
}
.norm-digit.leading-one {
  background: var(--color-sign-fill);
  border-color: var(--color-card-border);
}
.norm-digit.past-zero {
  opacity: 0.45;
  text-decoration: line-through;
}
.point-slider {
  transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.hop-arc-path {
  stroke-dasharray: 120;
  stroke-dashoffset: 0;
  animation: arc-draw 300ms ease-out;
}
@keyframes arc-draw {
  from {
    stroke-dashoffset: 120;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes digit-drop {
  0% {
    opacity: 0.6;
    transform: translateY(-12px) scale(0.92);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .bit-tile.fresh,
  .drop-badge,
  .hop-arc-path {
    animation: none;
  }
  .point-slider,
  .norm-digit {
    transition: none;
  }
}
</style>
