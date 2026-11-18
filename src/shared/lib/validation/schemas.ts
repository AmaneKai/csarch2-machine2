import { z } from 'zod'
import { fail, type Result, succeed } from '../result'

export const roundingModeSchema = z.enum(['chop', 'up', 'down', 'nearest'])
export type RoundingMode = z.infer<typeof roundingModeSchema>
export const roundingModes: readonly RoundingMode[] = roundingModeSchema.options

export const numberFormatSchema = z.enum(['decimal', 'binary'])
export type NumberFormat = z.infer<typeof numberFormatSchema>

export const digitCountModeSchema = z.enum(['frac', 'sig'])
export type DigitCountMode = z.infer<typeof digitCountModeSchema>

export const operandFormatSchema = z.enum(['decimal', 'hex'])
export type OperandFormat = z.infer<typeof operandFormatSchema>

export const additionMethodSchema = z.enum(['no-grs', 'exact'])
export type AdditionMethod = z.infer<typeof additionMethodSchema>

export const arithmeticOperationSchema = z.enum(['add', 'mul'])
export type ArithmeticOperation = z.infer<typeof arithmeticOperationSchema>

export const folderIdSchema = z.enum(['convert', 'rounding', 'arithmetic', 'reference'])
export type FolderId = z.infer<typeof folderIdSchema>

export const stepParamSchema = z
  .string()
  .optional()
  .transform((raw, context) => {
    if (raw === undefined || raw === '') return 1
    if (!/^\d+$/.test(raw)) {
      context.addIssue({ code: 'custom', message: 'Step must be a positive whole number.' })
      return z.NEVER
    }
    const parsed = Number.parseInt(raw, 10)
    if (parsed < 1) {
      context.addIssue({ code: 'custom', message: 'Step must be at least 1.' })
      return z.NEVER
    }
    return parsed
  })

/** Parses an enum query parameter with a safe fallback when absent or invalid. */
export const parseEnumWithFallback = <Schema extends z.ZodTypeAny>(
  schema: Schema,
  raw: string | null,
  fallback: z.output<Schema>,
): z.output<Schema> => {
  const parsed = schema.safeParse(raw)
  return parsed.success ? parsed.data : fallback
}

/** Validates arbitrary untrusted input with a Zod schema and returns a Result. */
export const parseWithSchema = <Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
): Result<z.output<Schema>> => {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? 'Invalid input.')
  }
  return succeed(parsed.data)
}

/** Reads an optional numeric string query parameter into a number or NaN when blank. */
export const parseOptionalNumberText = (raw: string | null, fallback: number): number => {
  if (raw === null) return fallback
  return raw.trim() === '' ? Number.NaN : Number(raw)
}
