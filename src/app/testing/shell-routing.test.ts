import { describe, expect, it } from 'vitest'
import { parseShellRoute } from '../model'

describe('Test 1 - shell routes resolve lessons and cases [Positive]', () => {
  describe('Given: a lesson hash with query parameters', () => {
    describe('When: parseShellRoute reads it', () => {
      it('Then: it returns the matching lesson, clamped positive step, and params', () => {
        const parsed = parseShellRoute('#/convert/decimal/3?value=0.1&mode=up')
        expect(parsed.kind).toBe('lesson')
        if (parsed.kind === 'lesson') {
          expect(parsed.meta.id).toBe('convert/decimal')
          expect(parsed.step).toBe(3)
          expect(parsed.params.get('value')).toBe('0.1')
          expect(parsed.params.get('mode')).toBe('up')
        }
      })
      it('Then: omitting the step defaults to step 1', () => {
        const parsed = parseShellRoute('#/rounding/ties')
        expect(parsed.kind).toBe('lesson')
        if (parsed.kind === 'lesson') {
          expect(parsed.meta.id).toBe('rounding/ties')
          expect(parsed.step).toBe(1)
        }
      })
    })
  })
  describe('Given: the cases hash', () => {
    describe('When: parseShellRoute reads #/cases', () => {
      it('Then: it returns the cases route', () => {
        expect(parseShellRoute('#/cases')).toEqual({ kind: 'cases' })
      })
    })
  })
})

describe('Test 2 - legacy URLs redirect to the shell lessons [Positive]', () => {
  describe('Given: empty or root hash URLs', () => {
    describe('When: parseShellRoute reads them', () => {
      it('Then: they open the learning app at the default lesson', () => {
        const to = '#/convert/decimal/1?value=12.375&mode=nearest'
        expect(parseShellRoute('')).toEqual({ kind: 'redirect', to })
        expect(parseShellRoute('#')).toEqual({ kind: 'redirect', to })
        expect(parseShellRoute('#/')).toEqual({ kind: 'redirect', to })
      })
    })
  })
  describe('Given: the QA hash', () => {
    describe('When: parseShellRoute reads #/qa', () => {
      it('Then: it opens the QA playground', () => {
        expect(parseShellRoute('#/qa')).toEqual({ kind: 'playground' })
      })
    })
  })
  describe('Given: the learning app entry routes', () => {
    describe('When: parseShellRoute reads them', () => {
      it('Then: they redirect to the default decimal lesson', () => {
        const to = '#/convert/decimal/1?value=12.375&mode=nearest'
        expect(parseShellRoute('#/learn')).toEqual({ kind: 'redirect', to })
        expect(parseShellRoute('#/plain')).toEqual({ kind: 'redirect', to })
      })
    })
  })
  describe('Given: old convert, rounding, and arithmetic routes', () => {
    describe('When: parseShellRoute reads them', () => {
      it('Then: they redirect to the corresponding shell lesson with preserved params', () => {
        expect(parseShellRoute('#/lessons/convert?value=NaN')).toEqual({
          kind: 'redirect',
          to: '#/convert/special/1?value=NaN&mode=nearest',
        })
        expect(parseShellRoute('#/rounding?value=0.1&digits=4')).toEqual({
          kind: 'redirect',
          to: '#/rounding/methods/1?value=0.1&digits=4',
        })
        expect(parseShellRoute('#/lessons/arith?a=1.5&b=2&op=mul&mode=chop')).toEqual({
          kind: 'redirect',
          to: '#/arithmetic/multiply/1?a=1.5&b=2&mode=chop',
        })
      })
    })
  })
})

describe('Test 3 - unknown or removed routes yield notfound [Negative]', () => {
  describe('Given: removed classic routes and malformed lesson steps', () => {
    describe('When: parseShellRoute reads them', () => {
      it('Then: they resolve to notfound', () => {
        expect(parseShellRoute('#/classic/convert')).toEqual({
          kind: 'notfound',
          hash: '#/classic/convert',
        })
        expect(parseShellRoute('#/gallery')).toEqual({
          kind: 'notfound',
          hash: '#/gallery',
        })
        expect(parseShellRoute('#/convert/decimal/0')).toEqual({
          kind: 'notfound',
          hash: '#/convert/decimal/0',
        })
        expect(parseShellRoute('#/convert/decimal/abc')).toEqual({
          kind: 'notfound',
          hash: '#/convert/decimal/abc',
        })
      })
    })
  })
})
