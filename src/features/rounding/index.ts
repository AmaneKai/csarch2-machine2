export {
  dotPosition,
  layoutTicks,
  lineLeft,
  lineRight,
  positionOf,
  spacingBetween,
  type Tick,
  type TickRole,
} from './model/numberline'
export {
  buildRoundingLesson,
  parseRoundingQuery,
  prepareRoundingLesson,
  type ResolvedRounding,
  type RoundingQuery,
  type RoundingFocus,
  type RoundingLesson,
  type RoundingPreparation,
  resolveRoundingLesson,
} from './model/rounding'
export { defaultDigits, type RoundingOptions } from './model/rounding-context'
export { methodLabels, roundingCopy } from './model/rounding-copy'
export { type RoundingExampleCase, roundingExampleCases } from './model/rounding-examples'
export { default as NumberLine } from './ui/NumberLine.svelte'
export { default as RoundingFields } from './ui/RoundingFields.svelte'
export { default as RoundingSceneHost } from './ui/RoundingSceneHost.svelte'
export { buildRoundingData, type RoundingData } from './stations/rounding-data'
