import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  contrastPairs,
  contrastRatio,
  decorativeOnly,
  largeTextMinimum,
  parseHex,
  parseTokens,
  requiredRatio,
  textMinimum,
} from '../index'

const css = readFileSync('src/shared/design/tokens.css', 'utf8')
const themes = { light: parseTokens(css, 'light'), dark: parseTokens(css, 'dark') }
const colorOf = (theme: 'light' | 'dark', name: string): string =>
  name.startsWith('#') ? name : themes[theme][name]

describe('Test 1 - the ratio maths is right [Positive]', () => {
  describe('Given: known pairs', () => {
    describe('When: the ratio is computed', () => {
      it('Then: black on white is 21 and a color on itself is 1', () => {
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
        expect(contrastRatio('#5b8def', '#5b8def')).toBeCloseTo(1, 5)
      })
      it('Then: text needs 4.5 and large text needs 3', () => {
        expect(requiredRatio(13)).toBe(textMinimum)
        expect(requiredRatio(20)).toBe(largeTextMinimum)
      })
      it('Then: a bad color throws', () => {
        expect(() => parseHex('blue')).toThrow()
      })
    })
  })
})

describe('Test 2 - every text and background pair passes [Positive]', () => {
  describe.each(
    (['light', 'dark'] as const).flatMap((theme) =>
      contrastPairs.map((pair) => ({ theme, ...pair })),
    ),
  )('Given: $theme $foreground on $background ($where)', (pair) => {
    describe('When: the ratio is computed', () => {
      it('Then: it meets the minimum for its size', () => {
        const ratio = contrastRatio(
          colorOf(pair.theme, pair.foreground),
          colorOf(pair.theme, pair.background),
        )
        expect(ratio).toBeGreaterThanOrEqual(pair.minimum ?? requiredRatio(pair.pixels))
      })
    })
  })
})

describe('Test 3 - faint is only used for decoration [Positive]', () => {
  describe('Given: the pair list', () => {
    describe('When: it is checked', () => {
      it('Then: no text pair uses a decorative token', () => {
        for (const pair of contrastPairs) {
          expect(decorativeOnly).not.toContain(pair.foreground)
        }
      })
    })
  })
})

const sourceFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return name === 'testing' ? [] : sourceFiles(path)
    return /\.(svelte|ts|css)$/.test(name) ? [path] : []
  })

describe('Test 4 - every color lives in the tokens file [Positive]', () => {
  describe('Given: all source files outside testing folders', () => {
    describe('When: they are searched for raw colors', () => {
      it('Then: only the tokens file has hex or rgb values', () => {
        const offenders = sourceFiles('src').filter((path) => {
          if (path.endsWith('tokens.css') || path.includes('/a11y/')) return false
          return /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(readFileSync(path, 'utf8'))
        })
        expect(offenders).toEqual([])
      })
    })
  })
})

describe('Test 5 - the tokens match the palette table [Positive]', () => {
  describe('Given: the light and dark themes', () => {
    describe('When: the key tokens are read', () => {
      it('Then: they equal the specified values', () => {
        expect(themes.light.bg).toBe('#f6f7f9')
        expect(themes.light.primary).toBe('#1d4ed8')
        expect(themes.light['frac-fill']).toBe('#e3f5ea')
        expect(themes.light['sign-strong']).toBe('#b4410f')
        expect(themes.dark.bg).toBe('#0e1116')
        expect(themes.dark.primary).toBe('#8ab4ff')
        expect(themes.dark['exp-strong']).toBe('#7fb8ff')
      })
    })
  })
})
