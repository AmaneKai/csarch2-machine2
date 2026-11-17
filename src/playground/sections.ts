import { arithmeticSections } from './arithmetic-sections'
import { binary32Sections } from './binary32-sections'
import { conversionSections } from './conversion-sections'
import { parsingSections } from './parsing-sections'
import { roundingDemoSections } from './rounding-demo-sections'
import type { PlaygroundSection } from './section-types'

export const sections: PlaygroundSection[] = [
  ...parsingSections,
  ...conversionSections,
  ...roundingDemoSections,
  ...arithmeticSections,
  ...binary32Sections,
]
