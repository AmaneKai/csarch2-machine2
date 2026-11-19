import { describe, expect, it } from 'vitest'
import {
  getAnimationSpeed,
  maximumAnimationSpeed,
  minimumAnimationSpeed,
  setAnimationSpeed,
} from '../animation-speed'

describe('Test 1 - the animation speed stays in range [Positive]', () => {
  describe('Given: values from the slider and outside it', () => {
    describe('When: the speed is set', () => {
      it('Then: it is kept, and clamped to the allowed range', () => {
        setAnimationSpeed(1.5)
        expect(getAnimationSpeed()).toBe(1.5)
        setAnimationSpeed(99)
        expect(getAnimationSpeed()).toBe(maximumAnimationSpeed)
        setAnimationSpeed(0.01)
        expect(getAnimationSpeed()).toBe(minimumAnimationSpeed)
        setAnimationSpeed(1)
        expect(getAnimationSpeed()).toBe(1)
      })
    })
  })
})
