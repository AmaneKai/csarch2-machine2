import { z } from 'zod'
import { bitFieldChips, type Lesson } from './lesson-types'

const createMoveContractSchema = (chipCount: number) =>
  z.object({
    placed: z
      .number()
      .int('Placed bit count must be a whole number.')
      .min(0, 'Placed bit count must be between 0 and 32.')
      .max(32, 'Placed bit count must be between 0 and 32.'),
    chips: z.array(z.string()).length(chipCount, `Expected ${chipCount} chip values per move.`),
  })

const createStepContractSchema = (chipCount: number) =>
  z.object({
    name: z.string(),
    moves: z.array(createMoveContractSchema(chipCount)).min(1),
  })

/** Validates structural invariants of a compiled lesson before the step player runs. */
export const assertValidLesson = (lesson: Lesson): void => {
  if (lesson.steps.length === 0) throw new Error('A lesson needs at least one step.')
  const chipCount = (lesson.chips ?? bitFieldChips).length
  const stepSchema = createStepContractSchema(chipCount)

  for (const step of lesson.steps) {
    if (step.moves.length === 0) throw new Error(`Step "${step.name}" needs at least one move.`)
    const result = stepSchema.safeParse(step)
    if (result.success) continue
    const issue = result.error.issues[0]
    if (issue?.path.includes('chips')) {
      const moveIndex = Number(issue.path[1] ?? 0)
      const actualLength = step.moves[moveIndex]?.chips.length ?? 0
      throw new RangeError(
        `Step "${step.name}" has a move with ${actualLength} chips, not ${chipCount}.`,
      )
    }
    throw new RangeError(`Step "${step.name}" has a move with placed outside 0 to 32.`)
  }
}
