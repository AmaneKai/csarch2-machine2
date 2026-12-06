<script lang="ts" module>
/** Kept outside the component so a re-created stage still knows which step it showed last. */
let lastData: object | null = null
let lastFocus: string | null = null
let lastStep = -1
let lastReplay = -1
</script>

<script lang="ts">
import { onDestroy, tick, untrack } from 'svelte'
import { markSceneAnimating } from '../../../shared/lib/motion'
import type { Method, RoundingData } from '../stations/rounding-data'
import {
  applyMinimumText,
  minimumScreenPixels,
  setMinimumTextUnits,
  currentTimeScale,
  setLessonPace,
} from '../../../shared/ui/scene-kit'
import { createRoundingStations, type RoundingFocus } from '../stations/rounding-scene'

type Props = { data: RoundingData; focus?: RoundingFocus; stepIndex: number; replayCount: number }
const { data, focus = 'methods', stepIndex, replayCount }: Props = $props()

let digitsSvg: SVGSVGElement | undefined = $state()
let tankSvg: SVGSVGElement | undefined = $state()
let lineSvg: SVGSVGElement | undefined = $state()
let resultSvg: SVGSVGElement | undefined = $state()
let runner: ReturnType<typeof createRoundingStations> | undefined
let chain: ReturnType<typeof setTimeout>[] = []
let measuring = $state(false)

// The four-methods lesson felt slow at 1x, so it plays at a bit under twice the shared pace.
const roundingPace = 0.55
setLessonPace(roundingPace)

const panels = $state<Record<'A' | 'B' | 'C' | 'D', { visible: boolean; opacity: number }>>({
  A: { visible: false, opacity: 1 },
  B: { visible: false, opacity: 1 },
  C: { visible: false, opacity: 1 },
  D: { visible: false, opacity: 1 },
})
let tankVisible = $state(false)
let barLabel = $state('')
const names: Record<Method, string> = {
  chop: 'Chop',
  up: 'Round up',
  down: 'Round down',
  nearest: 'Nearest, ties to even',
}
const rows = $state<Record<Method, { cells: [string, string, string] | null; hot: boolean }>>({
  chop: { cells: null, hot: false },
  up: { cells: null, hot: false },
  down: { cells: null, hot: false },
  nearest: { cells: null, hot: false },
})

const clearChain = (): void => {
  for (const id of chain) clearTimeout(id)
  chain = []
}

/** Same pattern as the conversion stage: step forward plays the station, anything else draws its end. */
const show = (target: number, play: boolean): void => {
  const active = runner
  if (!active) return
  clearChain()
  // While a lesson is being switched, the step of the old lesson can briefly be out of range.
  if (!active.stations[target]) return
  const positions = active.flat
    .map((entry, index) => ({ ...entry, index }))
    .filter((entry) => entry.k === target)
  const last = positions[positions.length - 1].index
  if (!play) {
    markSceneAnimating(0)
    active.go(last, -1)
    return
  }
  let previous = target === 0 ? -1 : active.first[target] - 1
  let delay = 0
  positions.forEach((entry, order) => {
    const from = previous
    chain.push(setTimeout(() => active.go(entry.index, from, order === 0), delay))
    previous = entry.index
    delay += (active.stations[target].moves[order].duration + 450) * currentTimeScale()
  })
  markSceneAnimating(delay)
}

/** Every drawing keeps its labels at least 11 screen pixels tall. The smallest scale decides. */
const syncTextFloor = (): void => {
  const drawings = [digitsSvg, tankSvg, lineSvg, resultSvg].filter(
    (svg): svg is SVGSVGElement => svg !== undefined && svg.clientWidth > 0,
  )
  if (drawings.length === 0) return
  const floors = drawings.map((svg) => {
    const view = svg.viewBox.baseVal
    const scale = Math.min(svg.clientWidth / view.width, svg.clientHeight / view.height)
    return Number.isFinite(scale) && scale > 0 ? minimumScreenPixels / scale : 0
  })
  // Each drawing gets the floor of its own scale. Text drawn later (the result pill) uses the
  // largest floor, which is safe for every drawing.
  drawings.forEach((svg, index) => {
    setMinimumTextUnits(floors[index])
    applyMinimumText(svg)
  })
  setMinimumTextUnits(Math.max(...floors))
}

$effect(() => {
  const watched = [digitsSvg, tankSvg, lineSvg, resultSvg].filter(
    (svg): svg is SVGSVGElement => svg !== undefined,
  )
  if (watched.length < 4) return
  const observer = new ResizeObserver(syncTextFloor)
  for (const svg of watched) observer.observe(svg)
  return () => observer.disconnect()
})

let runnerVersion = $state(0)

$effect(() => {
  if (!digitsSvg || !tankSvg || !lineSvg || !resultSvg) return
  const elements = { digitsSvg, tankSvg, lineSvg, resultSvg }
  const source = data
  const activeFocus = focus
  untrack(() => {
    runner?.stop()
    runner = createRoundingStations(
      {
        ...elements,
        panel: (id, visible, opacity = 1) => {
          panels[id].visible = visible
          panels[id].opacity = opacity
        },
        tankWrap: (visible) => {
          tankVisible = visible
        },
        barLabel: (text) => {
          barLabel = text
        },
        tableRow: (method, cells, hot = false) => {
          rows[method].cells = cells
          rows[method].hot = hot
        },
      },
      source,
      activeFocus,
    )
    const created = runner
    measuring = true
    void tick().then(() => {
      if (runner !== created) return
      // The floor depends on the scale and the scale on the viewBox, so settle them in passes.
      for (let pass = 0; pass < 4; pass += 1) {
        syncTextFloor()
        created.fit(8)
      }
      syncTextFloor()
      measuring = false
      void tick().then(() => {
        if (runner === created) runnerVersion += 1
      })
    })
  })
  return () => {
    clearChain()
    runner?.stop()
    runner = undefined
  }
})

$effect(() => {
  if (runnerVersion === 0) return
  const source = data
  const activeFocus = focus
  const step = stepIndex
  const replay = replayCount
  untrack(() => {
    const sameLesson = lastData === source && lastFocus === activeFocus
    const replayed = replay !== lastReplay && lastReplay !== -1
    const forward = sameLesson && Math.abs(step - lastStep) <= 1
    const shouldPlay = replayed || (step === 0 && !sameLesson) ? true : forward
    lastData = source
    lastFocus = activeFocus
    lastStep = step
    lastReplay = replay
    show(step, shouldPlay)
  })
  return clearChain
})

onDestroy(() => {
  markSceneAnimating(0)
  clearChain()
  runner?.stop()
  setLessonPace(1)
})
</script>

<!-- While measuring, every panel is drawn empty for a moment; hide that so no bare headings flash. -->
<div
  class="columns"
  class:measuring
  class:table-only={!measuring &&
    panels.D.visible &&
    !panels.A.visible &&
    !panels.B.visible &&
    !panels.C.visible}
  data-testid="rounding-scene"
>
  <div class="column" class:hidden={!measuring && !panels.A.visible}>
    <section
      class="flex flex-col min-h-0"
      class:hidden={!measuring && !panels.A.visible}
      style:opacity={panels.A.opacity}
      style:flex="136 1 0"
    >
      <p class="m-0 text-xs font-bold text-muted">The digits as blocks</p>
      <svg
        bind:this={digitsSvg}
        viewBox="0 0 380 136"
        role="img"
        aria-label="The digits as blocks. Green blocks are kept. Gray blocks are dropped."
        class="w-full h-full min-h-0"
      ></svg>
    </section>
    <section
      class="flex flex-col min-h-0"
      class:hidden={!measuring && !(panels.A.visible && tankVisible)}
      style:flex="108 1 0"
    >
      <!-- The comparison with half decides every method, so it sits above the tank, not under it. -->
      <p
        class="m-0 mx-2 self-center min-h-[28px] px-3 py-1 rounded-full border-[1.5px] text-sm font-bold text-ink text-center whitespace-nowrap"
        class:border-action-border={barLabel !== ''}
        class:bg-warn-fill={barLabel !== ''}
        class:border-transparent={barLabel === ''}
        data-testid="dropped-verdict"
      >
        {barLabel}
      </p>
      <svg
        bind:this={tankSvg}
        viewBox="0 0 380 108"
        role="img"
        aria-label="A tank that fills with the dropped part of one step. A black frame marks half."
        class="w-full h-full min-h-0"
      ></svg>
    </section>
  </div>
  <div class="column" class:hidden={!measuring && !panels.B.visible && !panels.C.visible}>
    <section
      class="flex flex-col min-h-0"
      class:hidden={!measuring && !panels.B.visible}
      style:opacity={panels.B.opacity}
      style:flex="230 1 0"
    >
      <p class="m-0 text-xs font-bold text-muted">The number line</p>
      <svg
        bind:this={lineSvg}
        viewBox="0 0 380 190"
        role="img"
        aria-label="A slab with pillars for the numbers the format can store. A striped ball marks the exact value."
        class="w-full h-full min-h-0"
      ></svg>
    </section>
    <section
      class="flex flex-col min-h-0"
      class:hidden={!measuring && !panels.C.visible}
      style:opacity={panels.C.opacity}
      style:flex="100 1 0"
    >
      <p class="m-0 text-xs font-bold text-muted">The result as blocks</p>
      <svg
        bind:this={resultSvg}
        viewBox="0 0 380 104"
        role="img"
        aria-label="The result as blocks: sign, carry and the kept digits."
        class="w-full h-full min-h-0"
      ></svg>
    </section>
  </div>
  <section
    class="table-panel min-h-0 overflow-auto"
    class:hidden={!measuring && !panels.D.visible}
    style:opacity={panels.D.opacity}
  >
    <p class="m-0 text-xs font-bold text-muted">All four methods</p>
    <table class="summary w-full text-xs font-mono border-collapse">
      <thead>
        <tr>
          <th>Method</th>
          <th class="number">Result</th>
          <th class="number">Decimal value</th>
          <th class="number">Error</th>
        </tr>
      </thead>
      <tbody>
        {#each Object.entries(names) as [method, label] (method)}
          {@const row = rows[method as Method]}
          <tr class="border-t border-line" class:bg-warn-fill={row.hot}>
            <td class="method">{label}</td>
            <td class="number">{row.cells?.[0] ?? '—'}</td>
            <td class="number">{row.cells?.[1] ?? '—'}</td>
            <td class="number">{row.cells?.[2] ?? '—'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
</div>

<style>
/* Redrawing a scene must not make the browser lay out the whole page again. */
svg {
  contain: layout paint;
}
/* Each column gets its own gap so values such as "+ 1.01" and "0.077484" never run together. */
.summary th,
.summary td {
  padding: 4px 10px 4px 0;
  text-align: left;
  white-space: nowrap;
  vertical-align: top;
}
.summary th:last-child,
.summary td:last-child {
  padding-right: 0;
}
.summary .number {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.summary .method {
  white-space: normal;
  min-width: 9ch;
}
.columns {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 100%;
  width: 100%;
  min-height: 0;
  padding: 4px 0;
}
/* The column rule sets display: flex, which beat the hidden utility, so a hidden column still kept
   its width. Hidden must win so the visible drawings get the whole stage. */
.columns .hidden {
  display: none;
}
.columns.measuring {
  visibility: hidden;
}
/* On the Compare step the table is the whole story, so it takes the stage and sits in the middle. */
.columns.table-only {
  justify-content: center;
  align-items: center;
}
.columns.table-only .table-panel {
  flex: 1 1 auto;
  max-width: 640px;
  padding: 0 12px;
  font-size: 14px;
}
.columns.table-only .table-panel :global(table) {
  font-size: 13px;
}
.column {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1 1 0;
  min-height: 0;
  min-width: 0;
}
@media (min-width: 600px) {
  .columns {
    flex-direction: row;
  }
  /* The number line is the busiest drawing, so it gets the wider column. */
  .column:first-child {
    flex: 0.7 1 0;
  }
  .column:last-child {
    flex: 1.5 1 0;
  }
}
</style>
