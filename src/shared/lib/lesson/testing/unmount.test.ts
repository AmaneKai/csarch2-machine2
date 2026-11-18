import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSceneEngine } from '../../../ui/register'
import { activeTweenCount, cancelAllTweens, flashOnChange, tween } from '../../motion'
import { createStepPlayer, type Lesson } from '../index'

const sampleLesson: Lesson = {
  steps: [
    {
      name: 'Sign',
      tag: 'STEP 1',
      title: 'Pick the sign bit',
      paragraphs: ['First paragraph.', 'Second paragraph.'],
      why: 'Key idea.',
      moves: [
        { caption: 'First', items: [], placed: 0, chips: ['', '', '', ''] },
        { caption: 'Second', items: [], placed: 1, chips: ['0', '', '', ''] },
      ],
    },
  ],
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cancelAllTweens()
  vi.useRealTimers()
})

describe('Test 1 - leaving a lesson leaves no timers or tweens [Positive]', () => {
  describe('Given: Step auto-play is running', () => {
    describe('When: the step player is destroyed', () => {
      it('Then: the auto-play timer is gone', () => {
        const player = createStepPlayer(sampleLesson, 0, { reducedMotion: () => false })
        player.startAutoPlay()
        expect(vi.getTimerCount()).toBe(1)
        player.destroy()
        expect(vi.getTimerCount()).toBe(0)
        expect(player.playing).toBe(false)
      })
    })
  })
  describe('Given: blocks are mid-animation after fast navigation', () => {
    describe('When: the scene engine is destroyed', () => {
      it('Then: no tween remains', () => {
        const engine = createSceneEngine(0, { reducedMotion: () => false })
        for (const placed of [1, 3, 9, 15, 32, 0, 5]) engine.setPlaced(placed)
        expect(activeTweenCount()).toBeGreaterThan(0)
        engine.destroy()
        expect(activeTweenCount()).toBe(0)
      })
    })
  })
  describe('Given: a chip flash is waiting on its timer', () => {
    describe('When: the action is destroyed', () => {
      it('Then: the ring is removed and the timer is cleared', () => {
        const classes = new Set<string>()
        const node = {
          classList: {
            add: (name: string) => classes.add(name),
            remove: (name: string) => classes.delete(name),
          },
        } as unknown as HTMLElement
        const action = flashOnChange(node, 'a')
        action.update('b')
        expect(classes.has('flashing')).toBe(true)
        expect(vi.getTimerCount()).toBe(1)
        action.destroy()
        expect(classes.has('flashing')).toBe(false)
        expect(vi.getTimerCount()).toBe(0)
      })
    })
  })
  describe('Given: tweens on plain objects and elements', () => {
    describe('When: cancelAllTweens runs on unmount', () => {
      it('Then: the registry is empty', () => {
        tween({ x: 0 }, { x: 10 }, { duration: 500 })
        tween({ y: 0 }, { y: 10 }, { duration: 500, delay: 200 })
        expect(activeTweenCount()).toBe(2)
        cancelAllTweens()
        expect(activeTweenCount()).toBe(0)
      })
    })
  })
})
