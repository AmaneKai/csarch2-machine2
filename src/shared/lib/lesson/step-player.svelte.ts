// Plays a lesson: tracks the current step, advances move by move and respects reduced-motion.
import { prefersReducedMotion, timing } from '../motion'
import { assertValidLesson } from './lesson-contract'
import { bitFieldChips, type Lesson, type LessonOptions } from './lesson-types'

export const createStepPlayer = (
  lesson: Lesson,
  initialStepIndex = 0,
  options: LessonOptions = {},
) => {
  assertValidLesson(lesson)
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion
  const clampStep = (index: number): number => Math.max(0, Math.min(lesson.steps.length - 1, index))

  let stepIndex = $state(clampStep(initialStepIndex))
  let moveIndex = $state(0)
  let playing = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const step = $derived(lesson.steps[stepIndex])
  const moveCount = $derived(step.moves.length)
  const move = $derived(step.moves[Math.min(moveIndex, moveCount - 1)])
  const placedBeforeStep = $derived(
    stepIndex === 0 ? 0 : (lesson.steps[stepIndex - 1].moves.at(-1)?.placed ?? 0),
  )

  const stop = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    playing = false
  }

  const scheduleNext = (): void => {
    const delay = moveIndex >= 5 ? timing.fastStepMoveMilliseconds : timing.stepMoveMilliseconds
    timer = setTimeout(() => {
      if (!playing) return
      if (moveIndex < moveCount - 1) {
        moveIndex += 1
        if (moveIndex < moveCount - 1) scheduleNext()
        else stop()
      } else {
        stop()
      }
    }, delay)
  }

  const startAutoPlay = (): void => {
    stop()
    if (moveCount <= 1) return
    if (reducedMotion()) {
      moveIndex = moveCount - 1
      return
    }
    playing = true
    scheduleNext()
  }

  return {
    get stepIndex() {
      return stepIndex
    },
    get moveIndex() {
      return moveIndex
    },
    get moveCount() {
      return moveCount
    },
    get stepCount() {
      return lesson.steps.length
    },
    get step() {
      return step
    },
    get move() {
      return move
    },
    get playing() {
      return playing
    },
    get placedBeforeStep() {
      return placedBeforeStep
    },
    get steps() {
      return lesson.steps
    },
    get chipDefinitions() {
      return lesson.chips ?? bitFieldChips
    },
    setStepIndex(index: number) {
      const next = clampStep(index)
      stepIndex = next
      moveIndex = 0
      startAutoPlay()
    },
    replayStep() {
      moveIndex = 0
      startAutoPlay()
    },
    togglePlay() {
      if (playing) {
        stop()
      } else {
        if (moveIndex >= moveCount - 1) moveIndex = 0
        startAutoPlay()
      }
    },
    nextMove() {
      stop()
      if (moveIndex < moveCount - 1) moveIndex += 1
    },
    backMove() {
      stop()
      if (moveIndex > 0) moveIndex -= 1
    },
    startAutoPlay,
    destroy: stop,
  }
}

export type StepPlayer = ReturnType<typeof createStepPlayer>
