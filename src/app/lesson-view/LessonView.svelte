<script lang="ts">
// Lesson page: builds the lesson from the URL, plays its steps and lays out the stage, guide and input fields.
import { onDestroy, untrack } from 'svelte'
import { BitStrips } from '../../features/arithmetic'
import {
  buildDecimalScene,
  buildPatternData,
  ConvertSceneHost,
  parseConvertQuery,
} from '../../features/conversion'
import {
  buildRoundingData,
  NumberLine,
  parseRoundingQuery,
  type RoundingFocus,
  RoundingSceneHost,
} from '../../features/rounding'
import { computeStepChanges, createStepPlayer } from '../../shared/lib/lesson'
import { cancelAllTweens } from '../../shared/lib/motion'
import { createSceneEngine } from '../../shared/ui/register'
import { allLessons, type LessonMeta, shellLessonHref } from '../model'
import ExamplesPopover from './ExamplesPopover.svelte'
import GuideCard from './GuideCard.svelte'
import LearnCard from './LearnCard.svelte'
import LessonHeader from './LessonHeader.svelte'
import MobileBar from './MobileBar.svelte'
import NumberFields from './NumberFields.svelte'
import { resolveLesson } from './resolve-lesson'
import Stage from './Stage.svelte'
import TimelineCard from './TimelineCard.svelte'

type Props = {
  meta: LessonMeta
  step: number
  params: URLSearchParams
  oncomplete: (lessonId: string) => void
}
const { meta, step, params, oncomplete }: Props = $props()

// The route hands over a new URLSearchParams on every step. Keying on its text keeps the resolved
// lesson, and with it the scene data, the same object until an input really changes.
const paramsText = $derived(params.toString())
const stableParams = $derived(new URLSearchParams(paramsText))
const metaId = $derived(meta.id)
const stableMeta = $derived.by(() => {
  void metaId
  return untrack(() => meta)
})
const resolved = $derived(resolveLesson(stableMeta, stableParams))

let player = $state<ReturnType<typeof createStepPlayer> | null>(null)
let playerLessonId = $state('')
let engine = $state<ReturnType<typeof createSceneEngine> | null>(null)
let stepAdvanceTimer: ReturnType<typeof setTimeout> | undefined
let singleMovePlaying = $state(false)
let lastLessonKey = ''
let stepAnnouncement = $state('')
let replayCount = $state(0)
let lastAnnouncedKey = ''

const clearStepAdvance = (): void => {
  if (stepAdvanceTimer !== undefined) clearTimeout(stepAdvanceTimer)
  stepAdvanceTimer = undefined
  singleMovePlaying = false
}

$effect(() => {
  if (!resolved.ok) {
    clearStepAdvance()
    player?.destroy()
    engine?.destroy()
    player = null
    playerLessonId = ''
    engine = null
    lastLessonKey = ''
    return
  }

  const key = `${meta.id}|${params.toString()}`
  const lessonData = resolved.lesson
  const bits = resolved.bits
  const targetStep = Math.max(0, Math.min(lessonData.steps.length - 1, step - 1))

  if (key !== lastLessonKey) {
    lastLessonKey = key
    untrack(() => {
      player?.destroy()
      engine?.destroy()
      const nextPlayer = createStepPlayer(lessonData, targetStep)
      player = nextPlayer
      playerLessonId = meta.id
      engine = bits !== undefined ? createSceneEngine(nextPlayer.move.placed) : null
      nextPlayer.startAutoPlay()
    })
  } else if (player && player.stepIndex !== targetStep) {
    untrack(() => {
      player?.setStepIndex(targetStep)
    })
  }
})

$effect(() => {
  const current = player
  const currentEngine = engine
  if (!current || !currentEngine) return
  const placed = current.move.placed
  untrack(() => currentEngine.setPlaced(placed))
})

$effect(() => {
  if (
    resolved.ok &&
    player &&
    playerLessonId === meta.id &&
    player.stepCount > 0 &&
    player.stepIndex === player.stepCount - 1
  ) {
    oncomplete(meta.id)
  }
})

$effect(() => {
  if (!player || playerLessonId !== meta.id) return
  const announceKey = `${meta.id}|${player.stepIndex}`
  if (lastAnnouncedKey === '') {
    lastAnnouncedKey = announceKey
    return
  }
  if (announceKey !== lastAnnouncedKey) {
    lastAnnouncedKey = announceKey
    stepAnnouncement = `Step ${player.stepIndex + 1} of ${player.stepCount}: ${player.step.name}. ${player.step.title}`
  }
})

onDestroy(() => {
  clearStepAdvance()
  player?.destroy()
  engine?.destroy()
  cancelAllTweens()
})

const currentParamsObject = (): Record<string, string> => {
  const result: Record<string, string> = {}
  for (const [key, val] of params.entries()) result[key] = val
  for (const [key, val] of Object.entries(meta.defaults)) {
    if (!(key in result)) result[key] = val
  }
  return result
}

const nextLesson = $derived.by(() => {
  const index = allLessons.findIndex((entry) => entry.id === meta.id)
  return allLessons[(index + 1) % allLessons.length]
})

const goToStep = (index: number): void => {
  if (!player) return
  clearStepAdvance()
  const clamped = Math.max(0, Math.min(player.stepCount - 1, index))
  window.location.hash = shellLessonHref(
    meta.folder,
    meta.lesson,
    clamped + 1,
    currentParamsObject(),
  )
}

/** New inputs always start the lesson over: step 1, first move, playing from a clean scene. */
const updateInputs = (nextParams: Record<string, string>): void => {
  clearStepAdvance()
  const href = shellLessonHref(meta.folder, meta.lesson, 1, nextParams)
  // Forget the current lesson so the effect builds a fresh player even when only the step changes.
  lastLessonKey = ''
  replayCount += 1
  if (window.location.hash === href) {
    // Same number and same step: the hash does not change, so restart by hand.
    if (!resolved.ok) return
    player?.destroy()
    engine?.destroy()
    const nextPlayer = createStepPlayer(resolved.lesson, 0)
    player = nextPlayer
    playerLessonId = meta.id
    engine = resolved.bits !== undefined ? createSceneEngine(nextPlayer.move.placed) : null
    lastLessonKey = `${meta.id}|${params.toString()}`
    nextPlayer.startAutoPlay()
    return
  }
  window.location.hash = href
}

const replay = (): void => {
  if (!player) return
  clearStepAdvance()
  player.replayStep()
  replayCount += 1
  engine?.replay(player.placedBeforeStep, player.move.placed)
}

const togglePlay = (): void => {
  if (!player) return
  if (singleMovePlaying) {
    clearStepAdvance()
    return
  }
  if (player.moveCount <= 1) {
    engine?.replay(player.placedBeforeStep, player.move.placed)
    if (player.stepIndex < player.stepCount - 1) {
      singleMovePlaying = true
      stepAdvanceTimer = setTimeout(() => {
        singleMovePlaying = false
        advanceByButton()
      }, 650)
    }
    return
  }
  player.togglePlay()
}

const advanceByButton = (): void => {
  if (!player) return
  clearStepAdvance()
  if (player.stepIndex < player.stepCount - 1) {
    goToStep(player.stepIndex + 1)
    return
  }
  window.location.hash = shellLessonHref(
    nextLesson.folder,
    nextLesson.lesson,
    1,
    nextLesson.defaults,
  )
}

const advanceByRightArrow = (): void => {
  if (!player || player.stepIndex >= player.stepCount - 1) return
  goToStep(player.stepIndex + 1)
}

const prevStep = (): void => {
  if (!player || player.stepIndex <= 0) return
  goToStep(player.stepIndex - 1)
}

const isTypingTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)

const isButtonTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && target.tagName === 'BUTTON'

const keyActions = new Map<string, () => void>([
  ['ArrowRight', advanceByRightArrow],
  ['ArrowLeft', prevStep],
  ['Home', () => goToStep(0)],
  ['End', () => goToStep((player?.stepCount ?? 1) - 1)],
  ['r', replay],
  ['R', replay],
])

const handleKey = (event: KeyboardEvent): void => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (isTypingTarget(event.target)) return
  if (event.key === ' ') {
    if (!isButtonTarget(event.target)) {
      togglePlay()
      event.preventDefault()
    }
    return
  }
  const action = keyActions.get(event.key)
  if (!action) return
  action()
  event.preventDefault()
}

const roundingFocus = $derived<RoundingFocus>(meta.lesson === 'ties' ? 'ties' : 'methods')
const roundingData = $derived.by(() => {
  if (stableMeta.kind !== 'rounding') return null
  const query = parseRoundingQuery(stableParams, stableMeta.defaults)
  return buildRoundingData(query.value, query.digits, query)
})
// The decimal lesson and the special-value lessons all draw their stage with the same stations.
const stationScene = $derived.by(() => {
  if (stableMeta.kind !== 'convert') return null
  const query = parseConvertQuery(stableParams, stableMeta.defaults)
  if (stableMeta.lesson === 'decimal') {
    return buildDecimalScene(query.value, query.mode)
  }
  return buildPatternData(query.value, query.mode)
})
const convertData = $derived(stationScene?.data ?? null)
</script>

<svelte:window onkeydown={handleKey} />

<p class="sr-only" aria-live="polite" aria-atomic="true" data-testid="step-live-region">
  {stepAnnouncement}
</p>

<div class="lesson-layout flex-1 min-h-0 grid gap-[12px]">
  <div class="center-col min-w-0 min-h-0 flex flex-col gap-1.5">
    <LessonHeader {meta} stepCount={resolved.ok ? resolved.lesson.steps.length : 1} />

    {#if !resolved.ok}
      <section
        class="p-4 border border-danger-ink rounded-card bg-danger-fill text-ink flex flex-col gap-2"
        role="alert"
      >
        <div class="flex items-center gap-2 flex-wrap pb-2 border-b border-line">
          <NumberFields {meta} {params} onupdate={updateInputs} />
          <ExamplesPopover examples={meta.examples} />
        </div>
        <h2 class="m-0">Invalid input</h2>
        <p class="m-0">{resolved.error}</p>
        <a href={shellLessonHref(meta.folder, meta.lesson, 1, meta.defaults)}>
          Reset to default input
        </a>
      </section>
    {:else if player}
      {@const nextLabel =
        player.stepIndex < player.stepCount - 1
          ? `Next: ${player.steps[player.stepIndex + 1].name}`
          : `Next lesson: ${nextLesson.shortTitle}`}
      {@const activeStep = player.step}
      {@const activeMoveIndex = player.moveIndex}
      {@const activeStepIndex = player.stepIndex}
      {@const current = player}
      <Stage
        {meta}
        {params}
        chipDefinitions={player.chipDefinitions}
        move={player.move}
        moveIndex={player.moveIndex}
        moveCount={player.moveCount}
        firstNewItem={player.moveIndex === 0
          ? 0
          : player.step.moves[player.moveIndex - 1].items.length}
        playing={player.playing || singleMovePlaying}
        bits={resolved.bits}
        blocks={engine?.blocks}
        fillScene={Boolean(convertData) || Boolean(roundingData)}
        hasCustomDiagram={Boolean(convertData) ||
          Boolean(roundingData) ||
          Boolean(resolved.roundingLesson) ||
          Boolean(player.move.board)}
        notice={resolved.notice}
        copyResult={resolved.copyResult}
        isResultStep={player.stepIndex === player.stepCount - 1}
        onupdate={updateInputs}
        onreplay={replay}
        ontoggleplay={togglePlay}
        onprevrow={() => player?.backMove()}
        onnextrow={() => player?.nextMove()}
      >
        {#snippet stageDiagram(currentMove)}
          {#if roundingData}
            <RoundingSceneHost
              data={roundingData}
              focus={roundingFocus}
              stepIndex={activeStepIndex}
              {replayCount}
            />
          {:else if convertData}
            <ConvertSceneHost
              data={convertData}
              plan={stationScene?.plan}
              stepIndex={activeStepIndex}
              {replayCount}
            />
          {:else if currentMove.board}
            <BitStrips board={currentMove.board} />
          {:else if resolved.roundingLesson && currentMove.line}
            <NumberLine
              ticks={resolved.roundingLesson.ticks}
              value={resolved.roundingLesson.valueNumber}
              valueLabel={resolved.roundingLesson.valueLabel}
              midpoint={currentMove.line.midpoint ? resolved.roundingLesson.midpoint : null}
              marks={currentMove.line.marks}
              selected={currentMove.line.selected}
              mode={currentMove.line.mode}
            />
          {/if}
        {/snippet}
      </Stage>

      <TimelineCard steps={player.steps} stepIndex={player.stepIndex} onjump={goToStep} />
    {/if}
  </div>

  {#if resolved.ok && player}
    {@const changes = computeStepChanges(resolved.lesson, player.stepIndex)}
    {@const nextLabel =
      player.stepIndex < player.stepCount - 1
        ? `Next: ${player.steps[player.stepIndex + 1].name}`
        : `Next lesson: ${nextLesson.shortTitle}`}
    <aside
      class="rail min-w-0 min-h-0 flex flex-col gap-2"
      aria-label="Guide and learning checklist"
    >
      <GuideCard
        step={player.step}
        stepIndex={player.stepIndex}
        stepCount={player.stepCount}
        {changes}
        watchOut={resolved.watchOut}
        canGoBack={player.stepIndex > 0}
        {nextLabel}
        onback={prevStep}
        onnext={advanceByButton}
      />
      <LearnCard items={meta.learn} stepIndex={player.stepIndex} stepCount={player.stepCount} />
    </aside>

    <MobileBar
      canGoBack={player.stepIndex > 0}
      {nextLabel}
      onback={prevStep}
      onnext={advanceByButton}
    />
  {/if}
</div>

<style>
.lesson-layout {
  grid-template-columns: minmax(0, 1fr) 304px;
}
@media (max-height: 700px) and (min-width: 1024px) {
  .rail > :global(.learn-card) {
    display: none;
  }
}
@media (max-width: 1023px) {
  .lesson-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .center-col {
    overflow: visible;
  }
}
</style>
