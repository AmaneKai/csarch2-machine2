<script lang="ts">
import { onDestroy, untrack } from 'svelte'
import {
  applyMinimumText,
  minimumScreenPixels,
  setMinimumTextUnits,
} from '../../../../shared/ui/scene-kit'
import type { Cursor } from '../../model/stations/asset-rows'
import type { StationPlan } from '../../model/stations/station-plan'
import { createArithmeticStations } from '../../stations/arithmetic-stations'

type Props = { plan: StationPlan; cursor: Cursor; animate: boolean; token: number }
const { plan, cursor, animate, token }: Props = $props()

let svg: SVGSVGElement | undefined = $state()
let runner: ReturnType<typeof createArithmeticStations> | undefined
let lastPosition = -1

/** Keeps every label at least 11 screen pixels tall, whatever the scale of the scene is. */
const syncTextFloor = (element: SVGSVGElement): void => {
  const view = element.viewBox.baseVal
  if (view.width === 0 || element.clientWidth === 0) return
  const scale = Math.min(element.clientWidth / view.width, element.clientHeight / view.height)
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

$effect(() => {
  if (!svg) return
  const element = svg
  const source = plan
  const station = cursor.stationIndex
  const move = cursor.moveIndex
  const play = animate
  token
  untrack(() => {
    if (!runner || runnerPlan !== source) {
      runner?.stop()
      runner = createArithmeticStations(element, source, () => syncTextFloor(element))
      runnerPlan = source
      lastPosition = -1
      for (let pass = 0; pass < 3; pass += 1) {
        syncTextFloor(element)
        runner.refit()
      }
      syncTextFloor(element)
    }
    const position = runner.first[station] + move
    runner.go(position, lastPosition, play && lastPosition < 0 && position === 0)
    lastPosition = position
  })
})

let runnerPlan: StationPlan | undefined

onDestroy(() => runner?.stop())
</script>

<svg
  bind:this={svg}
  preserveAspectRatio="xMidYMid meet"
  role="img"
  aria-label="Three rows hold number A, number B and the result. One machine works at a time above them."
  class="w-full h-full"
  data-testid="main-asset"
></svg>
