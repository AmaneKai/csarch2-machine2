import { readFileSync } from 'node:fs'
import { contrastPairs, contrastRatio, parseTokens, requiredRatio } from '../src/shared/lib/a11y'

const css = readFileSync('src/shared/design/tokens.css', 'utf8')
const themes = { light: parseTokens(css, 'light'), dark: parseTokens(css, 'dark') }
const colorOf = (theme: 'light' | 'dark', name: string): string =>
  name.startsWith('#') ? name : themes[theme][name]

let failures = 0
for (const theme of ['light', 'dark'] as const)
  for (const pair of contrastPairs) {
    const foreground = colorOf(theme, pair.foreground)
    const background = colorOf(theme, pair.background)
    const ratio = contrastRatio(foreground, background)
    const needed = pair.minimum ?? requiredRatio(pair.pixels)
    const status = ratio >= needed ? 'pass' : 'FAIL'
    if (status === 'FAIL') failures += 1
    console.log(
      `${status}  ${theme.padEnd(5)} ${ratio.toFixed(2).padStart(5)} (need ${needed})  ${pair.foreground} on ${pair.background}  ${pair.where}`,
    )
  }
if (failures > 0) {
  console.error(`${failures} pair(s) fail.`)
  process.exit(1)
}
console.log('All text pairs pass.')
