import { bitFieldChips, type Lesson } from './lesson-types'

export const trueExponentLabel = 'true exp'
export const storedExponentLabel = 'stored exp'

export type StoredRule = 'after-bias' | 'from-exponents'

const isStoredMove = (rule: StoredRule, stepName: string, moveIndex: number): boolean => {
  if (stepName === 'Result') return true
  if (rule === 'from-exponents') return stepName === 'Exponents'
  return stepName === 'Store exp' && moveIndex >= 1
}

export const applyExponentLabels = (lesson: Lesson, rule: StoredRule, chipIndex: number): void => {
  const definitions = lesson.chips ?? bitFieldChips
  let stored = false
  for (const step of lesson.steps) {
    step.moves.forEach((move, moveIndex) => {
      if (isStoredMove(rule, step.name, moveIndex)) stored = true
      move.chipLabels = definitions.map((definition, index) =>
        index === chipIndex ? (stored ? storedExponentLabel : trueExponentLabel) : definition.label,
      )
    })
  }
}
