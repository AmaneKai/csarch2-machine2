export {
  buildConvertLesson,
  type ConvertLesson,
  type ConvertPreparation,
  prepareConvertLesson,
} from './model/convert'
export {
  classifyConvertInput,
  type ConvertClassification,
  type ConvertContext,
} from './model/convert-context'
export {
  type CopyValues,
  convertCopy,
  fillCopy,
  modeLabels,
  type StepCopy,
} from './model/convert-copy'
export {
  type ConvertPageLesson,
  type ConvertPagePreparation,
  conversionModeOptions,
  convertLessonSlugFor,
  prepareConvertPageLesson,
  type ResolvedConversion,
  resolveConvertLesson,
} from './model/convert-dispatch'
export {
  type ConvertCaseGroup,
  type ConvertExampleCase,
  convertExampleCases,
  parseConvertQuery,
} from './model/convert-examples'
export { buildSpecialLesson, type SpecialLesson } from './model/special'
export { classifyInput, type InputKind } from './model/special-context'
export { default as ConvertSceneHost } from './ui/ConvertSceneHost.svelte'
export { default as ConversionFields } from './ui/ConversionFields.svelte'
export { buildConvertData, buildDecimalScene, type ConvertData } from './stations/convert-data'
export { createConvertStations } from './stations/convert-stations'
export { buildPatternData } from './stations/pattern-data'
export type { PlanItem } from './stations/convert-stations'
