const superscriptDigits: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
}

/** Renders an integer exponent as Unicode superscript characters. */
export const superscript = (value: number): string =>
  String(value)
    .split('')
    .map((character) => superscriptDigits[character])
    .join('')

/** Counts space-delimited words in a sentence for copy length checks. */
export const countSentenceWords = (sentence: string): number =>
  sentence.split(/\s+/).filter((word) => word !== '').length

/** Splits prose text into individual sentences. */
export const splitSentences = (text: string): string[] =>
  text.split(/(?<=[.!?])\s+/).filter((sentence) => sentence !== '')

/** Appends `.00` to plain integer strings when normalizing floating-point text fields. */
export const normalizeFloatText = (raw: string): string => {
  const trimmed = raw.trim()
  if (/^[+-]?\d+$/.test(trimmed)) return `${trimmed}.00`
  return trimmed
}

const placeholderPattern = /\{(\w+)\}/g
const exponentPattern = /\^(-?\d+)/g

/** Substitutes `{key}` placeholders and renders `^exponent` powers as superscripts. */
export const fillTemplate = (template: string, values: Record<string, string>): string => {
  const filled = template.replace(placeholderPattern, (_match, name: string) => {
    if (!(name in values)) throw new Error(`Unknown copy placeholder {${name}}.`)
    return values[name]
  })
  return filled.replace(exponentPattern, (_match, digits: string) => superscript(Number(digits)))
}
