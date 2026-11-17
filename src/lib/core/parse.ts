import { scaleByPower } from './exact-math'
import { fail, type Result, succeed } from './result'
import type { ExactRational, ParsedDecimal } from './types'

export const maximumDecimalExponent = 5000
export const maximumInputLength = 10000

const decimalPattern = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/
const hexadecimalPattern = /^[0-9a-fA-F]{8}$/
const exponentDigitLimit = 5

function readTrimmedInput(text: string, emptyMessage: string): Result<string> {
  if (typeof text !== 'string') return fail('Input must be text.')
  const trimmed = text.trim()
  if (trimmed === '') return fail(emptyMessage)
  if (trimmed.length > maximumInputLength) {
    return fail(`Input is too long (maximum ${maximumInputLength} characters).`)
  }
  return succeed(trimmed)
}

export function parseDecimal(text: string): Result<ParsedDecimal> {
  const input = readTrimmedInput(text, 'Input is empty. Enter a decimal number.')
  if (!input.ok) return input
  const trimmed = input.value

  const special = parseSpecialWord(trimmed)
  if (special) return succeed(special)

  const match = decimalPattern.exec(trimmed)
  if (!match) {
    return fail(
      `"${shorten(trimmed)}" is not a valid decimal number. Use digits with an optional sign, point and exponent (for example -12.375 or 1e-45).`,
    )
  }

  const [, signText, integerDigits, fractionDigits = '', exponentText] = match
  if (integerDigits === '' && fractionDigits === '') {
    return fail(`"${shorten(trimmed)}" has no digits.`)
  }

  const exponent = exponentText === undefined ? succeed(0) : parseExponent(exponentText)
  if (!exponent.ok) return exponent

  const digits = BigInt(`${integerDigits}${fractionDigits}` || '0')
  const scale = exponent.value - fractionDigits.length
  const { numerator, denominator } = scaleByPower(digits, 1n, 10, scale)
  const value: ExactRational = { negative: signText === '-', numerator, denominator }
  return succeed({ kind: 'finite', value })
}

function parseSpecialWord(text: string): ParsedDecimal | null {
  const lower = text.toLowerCase()
  if (lower === 'nan') return { kind: 'nan' }
  const negative = lower.startsWith('-')
  const unsigned = lower.startsWith('-') || lower.startsWith('+') ? lower.slice(1) : lower
  if (unsigned === 'inf' || unsigned === 'infinity') return { kind: 'infinity', negative }
  return null
}

function parseExponent(exponentText: string): Result<number> {
  const significantDigits = exponentText.replace(/^[+-]/, '').replace(/^0+/, '').length
  const exponent = significantDigits > exponentDigitLimit ? Infinity : Number(exponentText)
  if (Math.abs(exponent) > maximumDecimalExponent) {
    return fail(
      `Exponent is out of range. Use a value between -${maximumDecimalExponent} and ${maximumDecimalExponent}.`,
    )
  }
  return succeed(exponent)
}

export function parseHex32(text: string): Result<number> {
  const input = readTrimmedInput(text, 'Hex input is empty. Enter exactly 8 hex digits.')
  if (!input.ok) return input
  const trimmed = input.value

  const digits = /^0x/i.test(trimmed) ? trimmed.slice(2) : trimmed
  if (!hexadecimalPattern.test(digits)) {
    return fail(
      `"${shorten(trimmed)}" is not valid binary32 hex. Enter exactly 8 hex digits (0-9, A-F), with an optional 0x prefix.`,
    )
  }
  return succeed(Number.parseInt(digits, 16))
}

const binaryPattern = /^([+-]?)([01]*)(?:\.([01]*))?(?:\s*[xX*\u00d7]\s*2\^([+-]?\d+))?$/

export function parseBinaryNumber(text: string): Result<ExactRational> {
  const input = readTrimmedInput(text, 'Input is empty. Enter a binary number.')
  if (!input.ok) return input
  const trimmed = input.value

  const match = binaryPattern.exec(trimmed)
  if (!match) return fail(describeBinaryFailure(trimmed))

  const [, signText, integerDigits, fractionDigits = '', exponentText] = match
  if (integerDigits === '' && fractionDigits === '') {
    return fail(`"${shorten(trimmed)}" has no digits.`)
  }

  const exponent = exponentText === undefined ? succeed(0) : parseExponent(exponentText)
  if (!exponent.ok) return exponent

  const digits = BigInt(`0b${integerDigits}${fractionDigits}`)
  const scale = exponent.value - fractionDigits.length
  const { numerator, denominator } = scaleByPower(digits, 1n, 2, scale)
  return succeed({ negative: signText === '-', numerator, denominator })
}

function describeBinaryFailure(text: string): string {
  const mantissa = text.split(/[xX*\u00d7]/)[0]
  if (/[2-9]/.test(mantissa)) {
    return `"${shorten(text)}" is not a binary number: the only binary digits are 0 and 1.`
  }
  return `"${shorten(text)}" is not a valid binary number. Use 0 and 1 with an optional sign and point, or the form 1.101x2^3.`
}

function shorten(text: string): string {
  return text.length <= 30 ? text : `${text.slice(0, 27)}...`
}
