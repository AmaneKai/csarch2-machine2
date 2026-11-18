import { afterEach, describe, expect, it, vi } from 'vitest'
import { scaledDuration, staggerDelay, timing } from '../index'

const stubReducedMotion = (matches: boolean): void => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches }) })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Test 1 - scaledDuration respects reduced motion [Positive]', () => {
  describe('Given: reduced motion is on', () => {
    describe('When: scaledDuration(500) is called', () => {
      it('Then: it returns 0', () => {
        stubReducedMotion(true)
        expect(scaledDuration(500)).toBe(0)
      })
    })
  })
  describe('Given: reduced motion is off', () => {
    describe('When: scaledDuration(500) is called', () => {
      it('Then: it returns 500', () => {
        stubReducedMotion(false)
        expect(scaledDuration(500)).toBe(500)
      })
    })
  })
})

describe('Test 2 - the timing constants match the spec [Positive]', () => {
  describe('Given: section 7 of the design spec', () => {
    describe('When: the constants are read', () => {
      it('Then: every number matches', () => {
        expect(timing).toMatchObject({
          blockLandMilliseconds: 500,
          blockLiftPixels: 28,
          enterStaggerSignAndExponentMilliseconds: 110,
          enterStaggerFractionMilliseconds: 30,
          blockLeaveMilliseconds: 350,
          leaveStaggerMilliseconds: 15,
          ringMilliseconds: 1100,
          ringDelayMilliseconds: 350,
          guideCardMilliseconds: 360,
          guideCardStaggerMilliseconds: 50,
          guideCardRisePixels: 6,
          workRowMilliseconds: 380,
          workRowStaggerMilliseconds: 35,
          workRowRisePixels: 8,
          captionMilliseconds: 250,
          dotPullMilliseconds: 700,
          tickPulseMilliseconds: 200,
          chipFlashMilliseconds: 900,
          timelineFillMilliseconds: 700,
          reducedPlayMilliseconds: 900,
        })
      })
    })
  })
  describe('Given: a stagger step', () => {
    describe('When: staggerDelay is called', () => {
      it('Then: it multiplies index by step', () => {
        expect(staggerDelay(3, 35)).toBe(105)
      })
    })
  })
})
