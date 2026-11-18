import type { RoundingMode } from '../../../entities/ieee754'
import {
  buildChooseByModeStep,
  buildOverflowExponentStep,
  buildOverflowFractionStep,
  buildRoundCountStep,
  buildScaleStep,
  buildSpecialResultStep,
  buildSpecialSignStep,
  buildSubnormalExponentStep,
  buildSubnormalFractionStep,
  buildTooBigStep,
  buildTooSmallEvenStep,
  buildTooSmallStep,
  buildZeroLikeSteps,
} from '../../../entities/lesson'
import { applyExponentLabels, type Lesson, type StepDraft } from '../../../shared/lib/lesson'
import { buildSpecialContext, type SpecialContext, type SpecialKind } from './special-context'

export type SpecialLesson = Lesson & {
  input: string
  mode: RoundingMode
  kind: SpecialKind
  bits: string
  hex: string
}

const draftsOf = (context: SpecialContext): StepDraft[] => {
  switch (context.kind) {
    case 'zero':
    case 'infinity':
    case 'nan':
      return buildZeroLikeSteps(context)
    case 'overflow':
      return [
        buildSpecialSignStep(context),
        buildTooBigStep(context),
        buildChooseByModeStep(context),
        buildOverflowExponentStep(context),
        buildOverflowFractionStep(context),
        buildSpecialResultStep(context, false),
      ]
    case 'subnormal':
      return [
        buildSpecialSignStep(context),
        buildTooSmallStep(context),
        buildScaleStep(context),
        ...(context.scale?.exact ? [] : [buildRoundCountStep(context)]),
        buildSubnormalFractionStep(context),
        buildSubnormalExponentStep(context),
        buildSpecialResultStep(context, true),
      ]
    case 'underflowToZero':
      return [
        buildSpecialSignStep(context),
        buildTooSmallEvenStep(context),
        buildSpecialResultStep(context, true),
      ]
  }
}

export const buildSpecialLesson = (
  input: string,
  mode: RoundingMode = 'nearest',
): SpecialLesson => {
  const context = buildSpecialContext(input, mode)
  const lesson: SpecialLesson = {
    steps: draftsOf(context).map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` })),
    input: context.input,
    mode,
    kind: context.kind,
    bits: context.bits,
    hex: context.hex,
  }
  applyExponentLabels(lesson, 'after-bias', 1)
  return lesson
}
