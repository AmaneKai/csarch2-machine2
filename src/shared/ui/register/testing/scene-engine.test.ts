import { describe, expect, it } from 'vitest'
import { createSceneEngine, planTransition, restingBlock } from '../index'

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from }, (_, offset) => from + offset)

describe('Test 1 - blocks enter in batches [Positive]', () => {
  describe('Given: one block placed from none', () => {
    describe('When: planTransition(0, 1) is called', () => {
      it('Then: block 0 enters with no delay', () => {
        expect(planTransition(0, 1)).toEqual([{ id: 0, kind: 'enter', delay: 0 }])
      })
    })
  })
  describe('Given: the exponent blocks arrive', () => {
    describe('When: planTransition(1, 9) is called', () => {
      it('Then: blocks 1 to 8 enter 110 ms apart', () => {
        const plan = planTransition(1, 9)
        expect(plan.map((step) => step.id)).toEqual(range(1, 9))
        expect(plan.every((step) => step.kind === 'enter')).toBe(true)
        expect(plan.map((step) => step.delay)).toEqual([0, 110, 220, 330, 440, 550, 660, 770])
      })
    })
  })
  describe('Given: the fraction blocks arrive', () => {
    describe('When: planTransition(9, 32) is called', () => {
      it('Then: blocks 9 to 31 enter 30 ms apart', () => {
        const plan = planTransition(9, 32)
        expect(plan.map((step) => step.id)).toEqual(range(9, 32))
        expect(plan.map((step) => step.delay)).toEqual(
          range(0, 23).map((position) => position * 30),
        )
        expect(plan.at(-1)?.delay).toBe(660)
      })
    })
  })
})

describe('Test 2 - blocks leave in ascending order [Positive]', () => {
  describe('Given: the register goes back from 32 to 15 placed', () => {
    describe('When: planTransition(32, 15) is called', () => {
      it('Then: blocks 15 to 31 leave 15 ms apart', () => {
        const plan = planTransition(32, 15)
        expect(plan.map((step) => step.id)).toEqual(range(15, 32))
        expect(plan.every((step) => step.kind === 'leave')).toBe(true)
        expect(plan.map((step) => step.delay)).toEqual(
          range(0, 17).map((position) => position * 15),
        )
        expect(plan.at(-1)?.delay).toBe(240)
      })
    })
  })
})

describe('Test 3 - nothing moves when nothing changes [Boundary]', () => {
  describe('Given: the same placed count', () => {
    describe('When: planTransition(5, 5) is called', () => {
      it('Then: the plan is empty', () => {
        expect(planTransition(5, 5)).toEqual([])
      })
    })
  })
  describe('Given: a count outside 0 to 32', () => {
    describe('When: planTransition is called', () => {
      it('Then: it throws', () => {
        expect(() => planTransition(-1, 3)).toThrow(RangeError)
        expect(() => planTransition(3, 33)).toThrow(RangeError)
        expect(() => planTransition(1.5, 3)).toThrow(RangeError)
      })
    })
  })
})

describe('Test 4 - reduced motion snaps to the final state [Positive]', () => {
  describe('Given: an engine with reduced motion on', () => {
    describe('When: placed jumps up and back down', () => {
      it('Then: every block matches its resting state at once', () => {
        const engine = createSceneEngine(0, { reducedMotion: () => true })
        engine.setPlaced(32)
        expect(engine.blocks[31]).toEqual(restingBlock(31, 32))
        engine.setPlaced(9)
        for (const bit of range(0, 32)) expect(engine.blocks[bit]).toEqual(restingBlock(bit, 9))
        engine.destroy()
      })
    })
  })
})
