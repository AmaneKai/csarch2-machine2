// Display names of the four rounding modes.
import type { RoundingMode } from '../ieee754'

export const modeLabels: Record<RoundingMode, string> = {
  nearest: 'nearest, ties to even',
  chop: 'chop (toward zero)',
  up: 'round up (toward +∞)',
  down: 'round down (toward −∞)',
}
