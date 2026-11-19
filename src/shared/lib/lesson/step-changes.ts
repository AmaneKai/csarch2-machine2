import { bitFieldChips, type Lesson } from './lesson-types'

export type StepCategory = 'Input' | 'Work' | 'Round' | 'Result'

export type StepChange = {
  symbol: '+' | '−' | '~'
  text: string
  tone: 'add' | 'remove' | 'change'
}

export const stepCategoryOf = (stepName: string): StepCategory => {
  if (stepName === 'Sign' || stepName === 'Operands' || stepName === 'Binary') return 'Input'
  if (stepName === 'Result') return 'Result'
  if (
    stepName === 'Round' ||
    stepName.startsWith('Round ') ||
    stepName === 'Chop' ||
    stepName === 'Nearest' ||
    stepName === 'Compare' ||
    stepName === 'Middle' ||
    stepName === 'Exact'
  ) {
    return 'Round'
  }
  return 'Work'
}

export const computeStepChanges = (lesson: Lesson, stepIndex: number): StepChange[] => {
  // The page can briefly pair a new lesson with the step number of the old one while it switches.
  const step = lesson.steps[stepIndex]
  const currentMove = step?.moves.at(-1)
  if (!currentMove) return []

  const previousMove = stepIndex > 0 ? lesson.steps[stepIndex - 1].moves.at(-1) : undefined
  const chips = lesson.chips ?? bitFieldChips
  const changes: StepChange[] = []

  chips.forEach((chip, index) => {
    const nowValue = currentMove.chips[index] ?? ''
    const prevValue = previousMove?.chips[index] ?? ''
    const label = currentMove.chipLabels?.[index] ?? chip.label
    if (nowValue === prevValue) return
    if (prevValue === '' && nowValue !== '') {
      changes.push({ symbol: '+', text: `${label}: ${nowValue}`, tone: 'add' })
    } else if (nowValue === '' && prevValue !== '') {
      changes.push({ symbol: '−', text: `${label}: ${prevValue}`, tone: 'remove' })
    } else {
      changes.push({ symbol: '~', text: `${label}: ${prevValue} → ${nowValue}`, tone: 'change' })
    }
  })

  const prevPlaced = previousMove?.placed ?? 0
  const addedBits = currentMove.placed - prevPlaced
  if (addedBits > 0) {
    changes.push({
      symbol: '+',
      text: `${addedBits} register ${addedBits === 1 ? 'bit' : 'bits'} placed (${currentMove.placed}/32)`,
      tone: 'add',
    })
  }

  return changes
}
