export type Rgb = [number, number, number]

export const textMinimum = 4.5
export const largeTextMinimum = 3
export const largeTextPixels = 20

export const parseHex = (hex: string): Rgb => {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex))
    throw new Error(`Expected a color like #5b8def, got "${hex}".`)
  return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as Rgb
}

const linear = (channel: number): number => {
  const value = channel / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

export const luminanceOf = (hex: string): number => {
  const [red, green, blue] = parseHex(hex)
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

export const contrastRatio = (foreground: string, background: string): number => {
  const first = luminanceOf(foreground)
  const second = luminanceOf(background)
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)
  return (lighter + 0.05) / (darker + 0.05)
}

export type Theme = 'light' | 'dark'

export const parseTokens = (css: string, theme: Theme = 'light'): Record<string, string> => {
  const tokens: Record<string, string> = {}
  const pick = theme === 'light' ? 1 : 2
  for (const match of css.matchAll(
    /--color-([a-z0-9-]+):\s*(?:light-dark\((#[0-9a-fA-F]{6}),\s*(#[0-9a-fA-F]{6})\)|(#[0-9a-fA-F]{6}));/g,
  )) {
    tokens[match[1]] = match[4] ?? match[pick + 1]
  }
  return tokens
}

export const requiredRatio = (pixels: number): number =>
  pixels >= largeTextPixels ? largeTextMinimum : textMinimum
