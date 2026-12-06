<script lang="ts">
// The visual stage: the 32-bit register or the station scene, plus the working tape for the current step.
import ChevronLeft from '@lucide/svelte/icons/chevron-left'
import ChevronRight from '@lucide/svelte/icons/chevron-right'
import FileText from '@lucide/svelte/icons/file-text'
import Pause from '@lucide/svelte/icons/pause'
import Play from '@lucide/svelte/icons/play'
import RotateCcw from '@lucide/svelte/icons/rotate-ccw'
import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
import type { Snippet } from 'svelte'
import { type ChipDefinition, groupWorkBlocks, type Move } from '../../shared/lib/lesson'
import { captionFade, isSceneAnimating } from '../../shared/lib/motion'
import { type BlockState, Register } from '../../shared/ui/register'
import { WorkBlocksList } from '../../shared/ui/work'
import type { LessonMeta } from '../model'
import CopyResultBar from './CopyResultBar.svelte'
import ExamplesPopover from './ExamplesPopover.svelte'
import NumberFields from './NumberFields.svelte'
import {
  type CopyableResult,
  parseArithmeticQuery,
  parseConvertQuery,
  type StageNotice,
} from './resolve-lesson'
import { parseRoundingQuery } from '../../features/rounding'
import SpeedSlider from './SpeedSlider.svelte'
import StatChips from './StatChips.svelte'

type Props = {
  meta: LessonMeta
  params: URLSearchParams
  chipDefinitions: ChipDefinition[]
  move: Move
  moveIndex: number
  moveCount: number
  firstNewItem: number
  playing: boolean
  bits?: string
  blocks?: BlockState[]
  hasCustomDiagram?: boolean
  stageDiagram?: Snippet<[Move]>
  fillScene?: boolean
  notice?: StageNotice | null
  copyResult?: CopyableResult | null
  isResultStep?: boolean
  onupdate: (nextParams: Record<string, string>) => void
  onreplay: () => void
  ontoggleplay: () => void
  onprevrow: () => void
  onnextrow: () => void
}
const {
  meta,
  params,
  chipDefinitions,
  move,
  moveIndex,
  moveCount,
  firstNewItem,
  playing,
  bits,
  blocks,
  hasCustomDiagram = false,
  stageDiagram,
  fillScene = false,
  notice = null,
  copyResult = null,
  isResultStep = false,
  onupdate,
  onreplay,
  ontoggleplay,
  onprevrow,
  onnextrow,
}: Props = $props()

let mobileEditOpen = $state(false)
let workOpen = $state(false)
let workContainer: HTMLElement | undefined = $state()
const animating = $derived(isSceneAnimating())

/** Keeps the newest work row in view. It runs only when rows are added, not on every frame. */
$effect(() => {
  const container = workContainer
  if (!container) return
  let frame = 0
  const scrollToBottom = (): void => {
    frame = 0
    const bottom = container.scrollHeight
    if (container.scrollTop !== bottom) container.scrollTop = bottom
  }
  const schedule = (): void => {
    if (frame === 0) frame = requestAnimationFrame(scrollToBottom)
  }
  const observer = new MutationObserver(schedule)
  observer.observe(container, { childList: true, subtree: true })
  schedule()
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
})

const workBlocks = $derived(groupWorkBlocks(move.items, firstNewItem))
const hasTape = $derived(workBlocks.some((block) => block.type === 'tape'))
// With a self-explaining scene the rows are optional: they stay one click away.
const showRowsSection = $derived(
  (move.items.length > 0 || moveCount > 1) && (!fillScene || workOpen),
)
const useStageDiagram = $derived(
  Boolean(stageDiagram && (hasCustomDiagram || move.board || bits === undefined)),
)

const inputSummary = $derived.by(() => {
  if (meta.kind === 'convert') {
    const parsed = parseConvertQuery(params, meta.defaults)
    return `${parsed.value} · ${parsed.mode}`
  }
  if (meta.kind === 'rounding') {
    const parsed = parseRoundingQuery(params, meta.defaults)
    return `${parsed.value} · ${parsed.format} · ${parsed.digits} digits`
  }
  if (meta.kind === 'arithmetic') {
    const parsed = parseArithmeticQuery(params, meta.defaults)
    const symbol = meta.lesson === 'multiply' ? '×' : '+'
    return `${parsed.a} ${symbol} ${parsed.b}`
  }
  return meta.shortTitle
})

const handleUpdate = (nextParams: Record<string, string>): void => {
  mobileEditOpen = false
  onupdate(nextParams)
}
</script>

<section
  class:has-fill-scene={fillScene}
  class="stage-card flex-1 min-h-0 bg-card border border-line rounded-card shadow-card px-2.5 py-2 flex flex-col gap-1.5 overflow-hidden"
  aria-label="Lesson stage"
>
  <div class="shrink-0 flex flex-col gap-1.5">
    <div class="flex sm:hidden items-center justify-between gap-2">
      {#if meta.kind !== 'reference'}
        <div class="flex items-center gap-1.5 min-w-0 flex-1">
          <span
            class="px-2 py-1 rounded-control border border-line bg-bg text-xs font-mono font-bold text-ink truncate"
          >
            {inputSummary}
          </span>
          <button
            type="button"
            class="tool-btn shrink-0 inline-flex items-center gap-1 h-[32px] px-2.5 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
            aria-expanded={mobileEditOpen}
            onclick={() => (mobileEditOpen = !mobileEditOpen)}
          >
            <SlidersHorizontal size={12} aria-hidden="true" />
            Edit
          </button>
        </div>
      {/if}
      <div class="flex items-center gap-1.5 shrink-0">
        {#if fillScene}
          <button
            type="button"
            class="tool-btn inline-flex items-center gap-1 h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
            aria-expanded={workOpen}
            data-testid="work-toggle"
            onclick={() => (workOpen = !workOpen)}
          >
            <FileText size={12} aria-hidden="true" />
            {workOpen ? 'Hide work' : 'Work'}
          </button>
        {/if}
        <button
          type="button"
          class="tool-btn inline-flex items-center gap-1 h-[32px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
          onclick={onreplay}
          aria-label="Replay step"
        >
          <RotateCcw size={12} aria-hidden="true" />
          Replay
        </button>
        <button
          type="button"
          class="tool-btn inline-flex items-center gap-1 h-[32px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
          onclick={ontoggleplay}
          aria-label={playing ? 'Pause playback' : 'Play step'}
        >
          {#if playing}
            <Pause size={12} aria-hidden="true" />
            Pause
          {:else}
            <Play size={12} aria-hidden="true" />
            Play
          {/if}
        </button>
      </div>
    </div>

    {#if fillScene}
      <div class="flex sm:hidden justify-end">
        <SpeedSlider />
      </div>
    {/if}

    {#if mobileEditOpen}
      <div class="flex sm:hidden items-center gap-2 flex-wrap pt-1 border-t border-line">
        <NumberFields {meta} {params} onupdate={handleUpdate} />
        <ExamplesPopover
          examples={meta.examples}
          onpick={(example) => {
            if (example.folder === meta.folder && example.lesson === meta.lesson) {
              handleUpdate(example.params)
            }
          }}
        />
      </div>
    {/if}

    <div class="hidden sm:flex items-center justify-between gap-1.5 flex-wrap">
      <div class="flex items-center gap-1.5 flex-wrap min-w-0">
        <NumberFields {meta} {params} onupdate={handleUpdate} />
        <ExamplesPopover
          examples={meta.examples}
          onpick={(example) => {
            if (example.folder === meta.folder && example.lesson === meta.lesson) {
              handleUpdate(example.params)
            }
          }}
        />
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        {#if fillScene}
          <button
            type="button"
            class="tool-btn inline-flex items-center gap-1 h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
            aria-expanded={workOpen}
            data-testid="work-toggle"
            onclick={() => (workOpen = !workOpen)}
          >
            <FileText size={12} aria-hidden="true" />
            {workOpen ? 'Hide work' : 'Work'}
          </button>
        {/if}
        {#if fillScene}
          <SpeedSlider />
        {/if}
        <button
          type="button"
          class="tool-btn inline-flex items-center gap-1 h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
          onclick={onreplay}
          aria-label="Replay step"
        >
          <RotateCcw size={12} aria-hidden="true" />
          Replay
        </button>
        <button
          type="button"
          class="tool-btn inline-flex items-center gap-1 h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
          onclick={ontoggleplay}
          aria-label={playing ? 'Pause playback' : 'Play step'}
        >
          {#if playing}
            <Pause size={12} aria-hidden="true" />
            Pause
          {:else}
            <Play size={12} aria-hidden="true" />
            Play
          {/if}
        </button>
      </div>
    </div>
  </div>

  {#if notice}
    <p
      class="shrink-0 m-0 px-[10px] py-[5px] rounded-control bg-warn-fill border border-line-strong text-xs text-ink flex items-center justify-between gap-2 flex-wrap"
      role="status"
    >
      <span>{notice.text}</span>
      <a class="font-bold text-primary" href={notice.href}>{notice.linkLabel}</a>
    </p>
  {/if}

  <StatChips definitions={chipDefinitions} values={move.chips} labels={move.chipLabels} />

  <div
    class="scene-box relative flex-[1.45] min-h-[170px] border border-line rounded-control bg-bg px-3 py-2 flex gap-2 overflow-hidden"
    class:full-diagram={useStageDiagram && !fillScene}
    class:fill-scene={fillScene}
  >
    <div
      class="info-card z-[2] px-[10px] py-1.5 border-[1.5px] border-card-border rounded-control flex flex-col gap-0.5"
      aria-live="polite"
    >
      <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">
        <span class="live-dot" class:animating aria-hidden="true"></span>
        CURRENT ACTION
        <span class="status" class:animating aria-hidden="true">
          {animating ? 'animating…' : 'done ✓'}
        </span>
      </span>
      {#key move.caption}
        <p class="m-0 text-xs leading-[1.35] text-ink wrap-anywhere" use:captionFade>
          {move.caption}
        </p>
      {/key}
    </div>

    <div
      class="scene-diagram relative z-[1] flex-1 min-w-0 min-h-0 w-full flex justify-center"
      class:items-stretch={useStageDiagram}
      class:items-center={!useStageDiagram}
    >
      {#if useStageDiagram && stageDiagram}
        {@render stageDiagram(move)}
      {:else if bits !== undefined}
        <Register {bits} placed={move.placed} {blocks} />
      {/if}
    </div>
  </div>

  {#if isResultStep && copyResult}
    <CopyResultBar {copyResult} />
  {/if}

  {#if showRowsSection}
    <div
      class="work-panel flex-[0_1_auto] min-h-0 max-h-[168px] flex flex-col gap-1 border-t border-line pt-1"
      data-testid="work-area"
    >
      {#if moveCount > 1}
        <div class="shrink-0 flex items-center justify-between text-xs">
          <span class="font-bold text-muted">{hasTape ? 'Work tape' : 'Step detail'}</span>
          <div class="flex items-center gap-[6px]">
            <button
              type="button"
              class="w-[26px] h-[24px] border border-line-strong rounded-[4px] bg-bg text-ink cursor-pointer grid place-items-center disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={moveIndex === 0}
              onclick={onprevrow}
              aria-label="Previous row"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <span class="text-ink-2 font-bold">row {moveIndex + 1} of {moveCount}</span>
            <button
              type="button"
              class="w-[26px] h-[24px] border border-line-strong rounded-[4px] bg-bg text-ink cursor-pointer grid place-items-center disabled:opacity-40 disabled:cursor-not-allowed"
              disabled={moveIndex >= moveCount - 1}
              onclick={onnextrow}
              aria-label="Next row"
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      {/if}

      <section
        class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1"
        aria-label="Work details"
        bind:this={workContainer}
      >
        <WorkBlocksList blocks={workBlocks} {firstNewItem} />
      </section>
    </div>
  {/if}
</section>

<style>
.tool-btn {
  transition:
    transform 120ms ease,
    border-color 150ms ease,
    background-color 150ms ease;
}
.tool-btn:hover {
  border-color: var(--color-action-border);
  transform: translateY(-1px);
}
.tool-btn:active {
  transform: translateY(1px);
}
.live-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-ok-ink);
  margin-right: 4px;
  vertical-align: middle;
}
.live-dot.animating {
  background: var(--color-primary);
  animation: live-pulse 1s ease-in-out infinite;
}
.status {
  margin-left: 6px;
  font-weight: 700;
  letter-spacing: 0;
  text-transform: none;
  color: var(--color-ok-ink);
}
.status.animating {
  color: var(--color-primary);
}
@keyframes live-pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.8);
  }
}
@media (prefers-reduced-motion: reduce) {
  .live-dot.animating {
    animation: none;
  }
}
.scene-box::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image:
    radial-gradient(ellipse at 50% 55%, transparent 35%, var(--color-bg) 78%),
    repeating-linear-gradient(26.565deg, transparent 0 15.3px, var(--color-grid-line) 15.3px 16.1px),
    repeating-linear-gradient(
      -26.565deg,
      transparent 0 15.3px,
      var(--color-grid-line) 15.3px 16.1px
    );
}
.scene-box {
  flex-direction: row;
  align-items: center;
}
.info-card {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 230px;
  background: color-mix(in srgb, var(--color-card) 94%, transparent);
  box-shadow: 1.5px 2px 0 var(--color-shadow-ink);
}
.scene-diagram {
  height: 100%;
}
.scene-box.full-diagram {
  flex-direction: column;
  align-items: stretch;
}
.scene-box.full-diagram .info-card {
  position: relative;
  top: auto;
  right: auto;
  width: auto;
  flex: none;
}
.scene-box.full-diagram .scene-diagram {
  height: auto;
  min-height: 0;
}
@media (max-height: 760px) and (min-width: 1024px) {
  .work-panel {
    max-height: 128px;
  }
}
@media (max-width: 1200px) {
  .scene-box {
    flex-direction: column;
    align-items: stretch;
  }
  .info-card {
    position: relative;
    top: auto;
    right: auto;
    width: auto;
    flex: none;
  }
  .scene-diagram {
    height: auto;
  }
}
@media (max-width: 1023px) {
  .stage-card {
    flex: none;
    overflow: visible;
  }
  .scene-box {
    overflow: visible;
  }
  .work-panel {
    max-height: 260px;
  }
}
.stage-card.has-fill-scene {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
}
.stage-card.has-fill-scene .work-panel {
  max-height: 96px;
}
.scene-box.fill-scene {
  flex: 1 1 0;
  min-height: 260px;
  padding: 0;
}
.scene-box.fill-scene .scene-diagram {
  position: absolute;
  inset: 0;
  height: 100%;
}
/* Below 1200px the action card is no longer floating, so the scene starts under it, not behind it. */
@media (max-width: 1200px) {
  .scene-box.fill-scene .scene-diagram {
    position: relative;
    inset: auto;
    flex: 1 1 0;
    min-height: 0;
    height: auto;
  }
}
/* On phones the page scrolls, so the scene takes its own height instead of sharing a fixed one. */
@media (max-width: 1023px) {
  .stage-card.has-fill-scene {
    flex: none;
    overflow: visible;
  }
  .scene-box.fill-scene {
    flex: none;
    height: min(150vw, 640px);
  }
}
</style>
