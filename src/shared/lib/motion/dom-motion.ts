import { scaledDuration, timing } from './timing'
import { staggerDelay, tween } from './tween'

type RiseOptions = {
  distance: number
  duration: number
  staggerMilliseconds: number
}

/** Staggers opacity and vertical rise animations across newly added elements. */
export const riseIn = (targets: Element[], options: RiseOptions): void => {
  const duration = scaledDuration(options.duration)
  if (targets.length === 0 || duration === 0) return
  tween(
    targets,
    { opacity: [0, 1], translateY: [options.distance, 0] },
    {
      duration,
      delay: (_target, index) => staggerDelay(index, options.staggerMilliseconds),
      easing: 'outCubic',
    },
  )
}

/** Animates a guide card entering horizontally from the transition direction. */
export const guideCardEnter = (node: HTMLElement, direction: 1 | -1 = 1): void => {
  const duration = scaledDuration(timing.guideCardMilliseconds)
  if (duration === 0) return
  tween(
    node,
    { opacity: [0, 1], translateX: [40 * direction, 0] },
    { duration, easing: 'outCubic' },
  )
}

/** Animates newly revealed `.new` work rows inside a work container. */
export const workRowsEnter = (container: HTMLElement): void => {
  riseIn(Array.from(container.querySelectorAll('.new')), {
    distance: timing.workRowRisePixels,
    duration: timing.workRowMilliseconds,
    staggerMilliseconds: timing.workRowStaggerMilliseconds,
  })
}

/** Fades in a caption element when its text changes. */
export const captionFade = (node: HTMLElement): void => {
  const duration = scaledDuration(timing.captionMilliseconds)
  if (duration === 0) return
  tween(node, { opacity: [0, 1] }, { duration, easing: 'linear' })
}

/** Pops an active cell element into view with a subtle scale spring. */
export const popIn = (node: HTMLElement): void => {
  const duration = scaledDuration(timing.cellPopMilliseconds)
  if (duration === 0) return
  tween(node, { scale: [0.8, 1] }, { duration, easing: 'outBack' })
}

/** Svelte action that briefly flashes a stat chip when its displayed value changes. */
export const flashOnChange = (node: HTMLElement, initialValue: string) => {
  let previous = initialValue
  let timer: ReturnType<typeof setTimeout> | undefined
  const stopFlash = (): void => {
    clearTimeout(timer)
    node.classList.remove('flashing')
  }
  return {
    update(value: string) {
      if (value === previous) return
      previous = value
      const duration = scaledDuration(timing.chipFlashMilliseconds)
      if (duration === 0) return
      stopFlash()
      node.classList.add('flashing')
      timer = setTimeout(stopFlash, duration)
    },
    destroy: stopFlash,
  }
}
