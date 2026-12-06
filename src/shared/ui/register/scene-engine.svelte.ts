// Position and visibility state for the 32 register cubes as bits are placed.
import { cancel, prefersReducedMotion, scaledDuration, timing, tween } from '../../lib/motion'
import { assertBitIndex, bitCount, project, slotCoord } from './iso'
import { planTransition } from './plan'

export type BlockState = { x: number; y: number; opacity: number; ring: number }

export const slotPosition = (bit: number): { x: number; y: number } => {
  assertBitIndex(bit)
  const { i, j } = slotCoord(bit)
  return project(i, j)
}

export const hiddenBlock = (bit: number): BlockState => {
  const slot = slotPosition(bit)
  return { x: slot.x, y: slot.y - timing.blockLiftPixels, opacity: 0, ring: 0 }
}

export const landedBlock = (bit: number): BlockState => ({
  ...slotPosition(bit),
  opacity: 1,
  ring: 0,
})

export const restingBlock = (bit: number, placed: number): BlockState => {
  if (!Number.isInteger(placed) || placed < 0 || placed > bitCount) {
    throw new RangeError(`placed must be an integer from 0 to ${bitCount}, got ${placed}.`)
  }
  return bit < placed ? landedBlock(bit) : hiddenBlock(bit)
}

export type SceneEngineOptions = { reducedMotion?: () => boolean }

type BlockTargets = {
  motion: { x: number; y: number; opacity: number }
  ring: { ring: number }
}

const allBits = Array.from({ length: bitCount }, (_, bit) => bit)

export const createSceneEngine = (initialPlaced: number, options: SceneEngineOptions = {}) => {
  const reducedMotion = options.reducedMotion ?? prefersReducedMotion
  const records: BlockState[] = $state(allBits.map((bit) => restingBlock(bit, initialPlaced)))
  const targets: BlockTargets[] = allBits.map((bit) => {
    const { x, y, opacity, ring } = restingBlock(bit, initialPlaced)
    return { motion: { x, y, opacity }, ring: { ring } }
  })
  let placed = initialPlaced

  const writeState = (bit: number, state: BlockState): void => {
    targets[bit].motion.x = state.x
    targets[bit].motion.y = state.y
    targets[bit].motion.opacity = state.opacity
    targets[bit].ring.ring = state.ring
    records[bit].x = state.x
    records[bit].y = state.y
    records[bit].opacity = state.opacity
    records[bit].ring = state.ring
  }

  const copyMotion = (bit: number): void => {
    records[bit].x = targets[bit].motion.x
    records[bit].y = targets[bit].motion.y
    records[bit].opacity = targets[bit].motion.opacity
  }

  const cancelBlock = (bit: number): void => {
    cancel(targets[bit].motion)
    cancel(targets[bit].ring)
  }

  const snapBlock = (bit: number, state: BlockState): void => {
    cancelBlock(bit)
    writeState(bit, state)
  }

  const enter = (bit: number, delay: number): void => {
    snapBlock(bit, hiddenBlock(bit))
    const landed = landedBlock(bit)
    tween(
      targets[bit].motion,
      { x: landed.x, y: landed.y, opacity: 1 },
      {
        duration: scaledDuration(timing.blockLandMilliseconds),
        delay,
        easing: 'outCubic',
        onUpdate: () => copyMotion(bit),
        onComplete: () => writeState(bit, landed),
      },
    )
    tween(
      targets[bit].ring,
      { ring: [1, 0] },
      {
        duration: scaledDuration(timing.ringMilliseconds),
        delay: delay + timing.ringDelayMilliseconds,
        easing: 'linear',
        onUpdate: () => {
          records[bit].ring = targets[bit].ring.ring
        },
        onComplete: () => {
          records[bit].ring = 0
        },
      },
    )
  }

  const leave = (bit: number, delay: number): void => {
    cancelBlock(bit)
    records[bit].ring = 0
    const hidden = hiddenBlock(bit)
    tween(
      targets[bit].motion,
      { x: hidden.x, y: hidden.y, opacity: 0 },
      {
        duration: scaledDuration(timing.blockLeaveMilliseconds),
        delay,
        easing: 'outQuad',
        onUpdate: () => copyMotion(bit),
        onComplete: () => writeState(bit, hidden),
      },
    )
  }

  const snapAll = (count: number): void => {
    for (const bit of allBits) snapBlock(bit, restingBlock(bit, count))
    placed = count
  }

  const setPlaced = (next: number): void => {
    const plan = planTransition(placed, next)
    placed = next
    if (reducedMotion()) {
      for (const { id } of plan) snapBlock(id, restingBlock(id, next))
      return
    }
    for (const step of plan) {
      if (step.kind === 'enter') enter(step.id, step.delay)
      else leave(step.id, step.delay)
    }
  }

  return {
    get blocks() {
      return records
    },
    get placed() {
      return placed
    },
    setPlaced,
    replay(from: number, to: number) {
      snapAll(from)
      setPlaced(to)
    },
    settle() {
      snapAll(placed)
    },
    destroy() {
      for (const bit of allBits) cancelBlock(bit)
    },
  }
}

export type SceneEngine = ReturnType<typeof createSceneEngine>
