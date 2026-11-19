<script lang="ts">
import { Play, RotateCcw } from '@lucide/svelte'
import {
  CalcList,
  createStationPlayer,
  ArithmeticSceneHost,
  type StationPlan,
  stationStepOf,
} from '../../features/arithmetic'
import type { StepChange } from '../../shared/lib/lesson'
import GuideCard from './GuideCard.svelte'
import TimelineCard from './TimelineCard.svelte'

type Props = { plan: StationPlan; onnextlesson: () => void }
const { plan, onnextlesson }: Props = $props()

// The player is built once per plan: a new input makes the parent re-create this component.
// svelte-ignore state_referenced_locally
const player = createStationPlayer(plan.stations.map((station) => station.moves.length))
// svelte-ignore state_referenced_locally
const steps = plan.stations.map(stationStepOf)
const cursor = $derived(player.cursor)
const station = $derived(plan.stations[cursor.stationIndex])
const nextCaption = (): string => {
  const sameStation = cursor.moveIndex < station.moves.length - 1
  if (sameStation) return station.moves[cursor.moveIndex + 1]
  return plan.stations[cursor.stationIndex + 1]?.name ?? ''
}

const nextLabel = $derived(player.atEnd ? 'Next lesson' : `Next: ${nextCaption()}`)
const changes: StepChange[] = $derived(
  station.steps
    .slice(0, 1)
    .map((step) => ({ symbol: '~' as const, text: step.title, tone: 'change' as const })),
)

const advance = (): void => {
  if (player.atEnd) onnextlesson()
  else player.next()
}

const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)

const handleKey = (event: KeyboardEvent): void => {
  if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) return
  const actions: Record<string, () => void> = {
    ArrowRight: advance,
    ArrowLeft: () => player.back(),
    r: () => player.replay(),
    R: () => player.replay(),
    ' ': () => player.playStation(),
  }
  const action = actions[event.key]
  if (!action) return
  if (event.key === ' ' && event.target instanceof HTMLButtonElement) return
  action()
  event.preventDefault()
}
</script>

<svelte:window onkeydown={handleKey} />

<div class="grid gap-3 min-h-0 stations-grid">
  <section
    class="bg-card border border-line rounded-card shadow-card p-2.5 flex flex-col gap-2 min-w-0"
    aria-label="Lesson stage"
  >
    <div class="flex items-center justify-end gap-1.5">
      <button
        type="button"
        class="tool inline-flex items-center gap-1 h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
        onclick={() => player.replay()}
      >
        <RotateCcw size={12} aria-hidden="true" />
        Replay
      </button>
      <button
        type="button"
        class="tool inline-flex items-center gap-1 h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer"
        onclick={() => player.playStation()}
        data-testid="play-step"
      >
        <Play size={12} aria-hidden="true" />
        Play step
      </button>
    </div>
    <div
      class="stage border border-line rounded-control bg-bg h-[clamp(300px,55vh,640px)]"
      data-testid="stage"
    >
      <ArithmeticSceneHost
        {plan}
        {cursor}
        animate={player.draw === 'animate'}
        token={player.token}
      />
    </div>
    <CalcList {station} moveIndex={cursor.moveIndex} />
  </section>
  <GuideCard
    step={steps[cursor.stationIndex]}
    stepIndex={cursor.stationIndex}
    stepCount={steps.length}
    {changes}
    watchOut={[]}
    canGoBack={player.canGoBack}
    {nextLabel}
    onback={() => player.back()}
    onnext={advance}
  />
</div>
<TimelineCard {steps} stepIndex={cursor.stationIndex} onjump={(index) => player.jump(index)} />

<style>
.stations-grid {
  grid-template-columns: minmax(0, 1fr) 304px;
}
@media (max-width: 1023px) {
  .stations-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
