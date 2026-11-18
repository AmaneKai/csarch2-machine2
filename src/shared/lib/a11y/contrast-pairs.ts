export type ContrastPair = {
  foreground: string
  background: string
  pixels: number
  where: string
  minimum?: number
}

const sevenToOne = 7

const textOn = (
  foreground: string,
  backgrounds: string[],
  pixels: number,
  where: string,
  minimum?: number,
): ContrastPair[] =>
  backgrounds.map((background) => ({ foreground, background, pixels, where, minimum }))

const fills = ['sign-fill', 'exp-fill', 'frac-fill', 'primary-soft', 'warn-fill', 'danger-fill']

export const contrastPairs: ContrastPair[] = [
  ...textOn('ink', ['bg', 'card', ...fills], 14, 'body text and key numbers', sevenToOne),
  ...textOn('ink-2', ['bg', 'card'], 14, 'second text', sevenToOne),
  ...textOn('muted', ['bg', 'card'], 12, 'hints and labels', 4.5),
  ...textOn('muted', ['card'], 12, 'hints and labels on white', sevenToOne),
  ...textOn('primary', ['bg', 'card'], 14, 'links and current step', 4.5),
  ...textOn('on-primary', ['primary'], 14, 'primary button text', 4.5),
  ...textOn('sign-strong', ['card'], 14, 'sign label on a card', 4.5),
  ...textOn('exp-strong', ['card'], 14, 'exponent label on a card', 4.5),
  ...textOn('frac-strong', ['card'], 14, 'fraction label on a card', 4.5),
  ...textOn('danger-ink', ['card', 'danger-fill'], 14, 'errors and overflow', 4.5),
  ...textOn('ok-ink', ['card'], 14, 'success and exact', 4.5),
  ...textOn('line-strong', ['card', 'bg'], 14, 'borders of inputs, buttons and bit cells', 3),
  ...textOn('primary', ['card', 'bg'], 14, 'icons and focus ring', 3),
]

export const decorativeOnly = ['line', 'sign-fill', 'exp-fill', 'frac-fill']
