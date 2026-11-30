import { describe, expect, it } from 'vitest'
import { buildDecimalScene } from '../stations/convert-data'
import { prepareConvertPageLesson } from '../index'

const inputs = ['256', '1000', '10000000000', '1e38', '1000000.1', '0.001', '1e-30', '16777215.5']
const stripCellLimit = 10
const beltLimit = 9

const sceneFor = (input: string) => {
  const scene = buildDecimalScene(input, 'nearest')
  if (!scene) throw new Error(`No scene for ${input}`)
  return scene
}

describe.each(inputs)('Test 1 - %s gets an animated scene [Positive]', (input) => {
  describe('Given: a normal number too long to draw in full', () => {
    describe('When: the scene data is built', () => {
      it('Then: the strip and belts fit the stage', () => {
        const { data } = sceneFor(input)
        expect(data.cells.length).toBeLessThanOrEqual(stripCellLimit)
        expect(data.hv.length).toBeLessThanOrEqual(beltLimit)
        expect(data.db.length).toBeLessThanOrEqual(beltLimit)
      })
      it('Then: the shift counter ends on the true exponent', () => {
        const { data } = sceneFor(input)
        expect(data.shiftCounts.at(-1) ?? 0).toBe(Math.abs(data.e))
      })
      it('Then: there is one station for every lesson step', () => {
        const preparation = prepareConvertPageLesson(input, 'nearest')
        if (preparation.kind !== 'lesson') throw new Error(`No lesson for ${input}`)
        expect(preparation.lesson.steps.length).toBe(sceneFor(input).plan?.length ?? 6)
      })
    })
  })
})

describe('Test 2 - a rounding carry reaches the fraction station [Positive]', () => {
  describe('Given: 16777215.5', () => {
    describe('When: the scene data is built', () => {
      it('Then: the kept digits are zeros and the exponent rises by one', () => {
        const { data } = sceneFor('16777215.5')
        expect(data.eFinal).toBe(data.e + 1)
        expect(data.fd).toMatch(/^0+$/)
        expect(data.frac.startsWith(data.fd)).toBe(true)
      })
    })
  })
})
