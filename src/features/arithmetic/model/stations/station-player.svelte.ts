import { prefersReducedMotion } from '../../../../shared/lib/motion'
import type { Cursor } from './asset-rows'

const playIntervalMilliseconds = 1500

export type DrawMode = 'animate' | 'final'

/**
 * Walks through the lesson one move at a time.
 *
 * Why two draw modes: Next plays the move with its animation. Back, Jump and Replay must not
 * replay a machine that already ran, so they ask the stage to draw the finished move directly.
 */
export const createStationPlayer = (moveCounts: number[]) => {
  if (moveCounts.length === 0 || moveCounts.some((count) => count < 1)) {
    throw new RangeError('Every station needs at least one move.')
  }
  let stationIndex = $state(0)
  let moveIndex = $state(0)
  let draw = $state<DrawMode>('final')
  let token = $state(0)
  let playing = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const moveAt = (station: number, move: number, mode: DrawMode): void => {
    stationIndex = station
    moveIndex = move
    draw = mode
    token += 1
  }
  const lastMove = (station: number): number => moveCounts[station] - 1
  const atEnd = (): boolean =>
    stationIndex === moveCounts.length - 1 && moveIndex === lastMove(stationIndex)

  const stop = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
    playing = false
  }

  const next = (): void => {
    if (moveIndex < lastMove(stationIndex)) moveAt(stationIndex, moveIndex + 1, 'animate')
    else if (stationIndex < moveCounts.length - 1) moveAt(stationIndex + 1, 0, 'animate')
  }

  const schedule = (): void => {
    timer = setTimeout(() => {
      if (!playing) return
      if (moveIndex >= lastMove(stationIndex)) {
        stop()
        return
      }
      next()
      schedule()
    }, playIntervalMilliseconds)
  }

  return {
    get cursor(): Cursor {
      return { stationIndex, moveIndex }
    },
    get draw() {
      return draw
    },
    get token() {
      return token
    },
    get playing() {
      return playing
    },
    get canGoBack() {
      return stationIndex > 0 || moveIndex > 0
    },
    get atEnd() {
      return atEnd()
    },
    next() {
      stop()
      next()
    },
    back() {
      stop()
      if (moveIndex > 0) moveAt(stationIndex, moveIndex - 1, 'final')
      else if (stationIndex > 0) moveAt(stationIndex - 1, lastMove(stationIndex - 1), 'final')
    },
    jump(station: number) {
      stop()
      const clamped = Math.max(0, Math.min(moveCounts.length - 1, station))
      moveAt(clamped, 0, 'final')
    },
    replay() {
      stop()
      moveAt(stationIndex, moveIndex, 'final')
    },
    /** Plays the rest of the current station, one move at a time. */
    playStation() {
      stop()
      if (prefersReducedMotion()) {
        moveAt(stationIndex, lastMove(stationIndex), 'final')
        return
      }
      if (moveIndex >= lastMove(stationIndex)) moveAt(stationIndex, 0, 'final')
      playing = true
      schedule()
    },
    destroy: stop,
  }
}

export type StationPlayer = ReturnType<typeof createStationPlayer>
