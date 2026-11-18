import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStepPlayer, type Lesson, type Step } from '../index'

const emptyChips = ['', '', '', '']

const buildStep = (name: string, moveCount: number): Step => ({
  name,
  tag: name.toUpperCase(),
  title: name,
  paragraphs: ['one', 'two'],
  why: 'because',
  moves: Array.from({ length: moveCount }, (_, index) => ({
    caption: `${name} ${index}`,
    items: [],
    placed: 0,
    chips: emptyChips,
  })),
})

const lesson: Lesson = {
  steps: [buildStep('Alpha', 3), buildStep('Beta', 3), buildStep('Gamma', 1)],
}

describe('Test 1 - step player navigates moves and clamps steps [Positive]', () => {
  describe('Given: a step player starting at step 0', () => {
    describe('When: moving forward, backward, and jumping steps', () => {
      it('Then: moveIndex and stepIndex stay within bounds', () => {
        const player = createStepPlayer(lesson, 0, { reducedMotion: () => false })
        expect(player.stepIndex).toBe(0)
        expect(player.moveIndex).toBe(0)
        player.backMove()
        expect(player.moveIndex).toBe(0)
        player.nextMove()
        player.nextMove()
        expect(player.moveIndex).toBe(2)
        player.nextMove()
        expect(player.moveIndex).toBe(2)
        player.setStepIndex(99)
        expect(player.stepIndex).toBe(2)
        player.destroy()
      })
    })
  })
})

describe('Test 2 - auto-play advances through moves and stops at step end [Positive]', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })
  describe('Given: a multi-move step with reduced motion off', () => {
    describe('When: startAutoPlay runs', () => {
      it('Then: it advances move by move and stops on the last move', () => {
        const player = createStepPlayer(lesson, 0, { reducedMotion: () => false })
        player.startAutoPlay()
        expect(player.playing).toBe(true)
        vi.advanceTimersByTime(650)
        expect(player.moveIndex).toBe(1)
        vi.advanceTimersByTime(650)
        expect(player.moveIndex).toBe(2)
        expect(player.playing).toBe(false)
        player.destroy()
      })
    })
  })
  describe('Given: reduced motion is on', () => {
    describe('When: startAutoPlay runs', () => {
      it('Then: it jumps straight to the last move of the step', () => {
        const player = createStepPlayer(lesson, 0, { reducedMotion: () => true })
        player.startAutoPlay()
        expect(player.moveIndex).toBe(2)
        expect(player.playing).toBe(false)
        player.destroy()
      })
    })
  })
})

describe('Test 3 - invalid lessons fail fast [Negative]', () => {
  describe('Given: an empty lesson or empty step', () => {
    describe('When: createStepPlayer is called', () => {
      it('Then: it throws a contract error', () => {
        expect(() => createStepPlayer({ steps: [] })).toThrow()
        expect(() => createStepPlayer({ steps: [buildStep('Empty', 0)] })).toThrow()
      })
    })
  })
})
