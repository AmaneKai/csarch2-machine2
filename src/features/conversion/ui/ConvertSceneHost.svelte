<script lang="ts" module>
/**
 * The stage can be re-created while a lesson is open (the host page re-renders its snippet when a
 * move changes). The last shown step is therefore kept here, outside the component, so that moving
 * forward one step still plays the station instead of jumping to its end.
 */
let lastData: object | null = null
let lastStep = -1
let lastReplay = -1
</script>

<script lang="ts">
import { onDestroy, untrack } from 'svelte'
import { markSceneAnimating } from '../../../shared/lib/motion'
import type { ConvertData } from '../stations/convert-data'
import { createConvertStations, type PlanItem } from '../stations/convert-stations'
import {
  applyMinimumText,
  minimumScreenPixels,
  setMinimumTextUnits,
  currentTimeScale,
} from '../stations/scene-kit'

type Props = { data: ConvertData; plan?: PlanItem[]; stepIndex: number; replayCount: number }
const { data, plan, stepIndex, replayCount }: Props = $props()

let svg: SVGSVGElement | undefined = $state()
let runner: ReturnType<typeof createConvertStations> | undefined
let chain: ReturnType<typeof setTimeout>[] = []

const clearChain = (): void => {
  for (const id of chain) clearTimeout(id)
  chain = []
}

/**
 * The lesson's steps are the stations. Moving forward one step plays the station's moves one after
 * another, as the sample does. Going back one step plays the step it lands on the same way. A
 * longer jump draws the station's finished state directly.
 */
const show = (target: number, play: boolean): void => {
  const active = runner
  if (!active) return
  clearChain()
  const { lesson } = active
  // While a lesson is being switched, the step of the old lesson can briefly be out of range.
  if (!lesson.steps[target]) return
  const positions = lesson.flat
    .map((entry, index) => ({ ...entry, index }))
    .filter((entry) => entry.k === target)
  // A note machine leaves the stage when it is done, so a jump shows it as it looks while it speaks.
  const isNote = lesson.steps[target].moves[0].id.startsWith('note.')
  const last = positions[isNote ? 0 : positions.length - 1].index
  if (!play) {
    markSceneAnimating(0)
    active.go(last, -1)
    return
  }
  let previous = target === 0 ? -1 : lesson.first[target] - 1
  let delay = 0
  positions.forEach((entry, order) => {
    const from = previous
    chain.push(setTimeout(() => active.go(entry.index, from, order === 0), delay))
    previous = entry.index
    delay += (lesson.steps[target].moves[order].duration + 450) * currentTimeScale()
  })
  markSceneAnimating(delay)
}

/** Keeps every label at least 11 screen pixels tall, whatever the scale of the scene is. */
const syncTextFloor = (element: SVGSVGElement): void => {
  const current = element.viewBox.baseVal
  if (current.width === 0 || element.clientWidth === 0) return
  // The scene zooms out in the hex step, so the floor follows the smallest scale it will have.
  const views = runner?.views
  const candidates = views ? [views.base, views.wide, current] : [current]
  const scale = Math.min(
    ...candidates.map((view) =>
      Math.min(element.clientWidth / view.width, element.clientHeight / view.height),
    ),
  )
  setMinimumTextUnits(minimumScreenPixels / scale)
  applyMinimumText(element)
}

$effect(() => {
  if (!svg) return
  const watched = svg
  const observer = new ResizeObserver(() => syncTextFloor(watched))
  observer.observe(watched)
  return () => observer.disconnect()
})

let runnerVersion = $state(0)

/** Builds the stage once per lesson. Moving between steps reuses it instead of redrawing it. */
$effect(() => {
  if (!svg) return
  const element = svg
  const source = data
  untrack(() => {
    runner?.stop()
    runner = createConvertStations(element, source, () => syncTextFloor(element), plan)
    // The floor depends on the scale and the scale on the viewBox, so settle them in a few passes.
    for (let pass = 0; pass < 3; pass += 1) {
      syncTextFloor(element)
      runner.refit()
    }
    syncTextFloor(element)
    runnerVersion += 1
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
  const step = stepIndex
  const replay = replayCount
  untrack(() => {
    const sameLesson = lastData === source
    const replayed = replay !== lastReplay && lastReplay !== -1
    const forward = sameLesson && Math.abs(step - lastStep) <= 1
    show(step, replayed || (step === 0 && !sameLesson) ? true : forward)
    lastData = source
    lastStep = step
    lastReplay = replay
  })
  return clearChain
})

onDestroy(() => {
  markSceneAnimating(0)
  clearChain()
  runner?.stop()
})
</script>

<svg
  bind:this={svg}
  preserveAspectRatio="xMidYMid meet"
  role="img"
  aria-label="The conversion stage: machines work one at a time and send their results to the number strip and the register."
  class="w-full h-full max-h-full"
  data-testid="convert-scene"
></svg>

<style>
/* Redrawing the scene must not make the browser lay out the whole page again. */
svg {
  contain: layout paint;
}
</style>
