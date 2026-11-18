import { animate, type JSAnimation } from 'animejs'

export type TweenTarget = object
export type TweenValue = number | [number, number]
export type TweenDelay = number | ((target: unknown, index: number, total: number) => number)
export type TweenOptions = {
  duration: number
  delay?: TweenDelay
  easing?: string
  onUpdate?: () => void
  onBegin?: () => void
  onComplete?: () => void
}

const doNothing = (): void => {}

const running = new WeakMap<TweenTarget, JSAnimation>()
const active = new Set<JSAnimation>()

export const activeTweenCount = (): number => active.size

export const cancelAllTweens = (): void => {
  for (const animation of active) animation.cancel()
  active.clear()
}

export const cancel = (target: TweenTarget): void => {
  const animation = running.get(target)
  if (animation) {
    animation.cancel()
    active.delete(animation)
  }
  running.delete(target)
}

export const staggerDelay = (index: number, step: number): number => index * step

export const tween = (
  target: TweenTarget,
  to: Record<string, TweenValue>,
  options: TweenOptions,
): void => {
  cancel(target)
  const animation = animate(target as never, {
    ...to,
    duration: options.duration,
    delay: (options.delay ?? 0) as never,
    ease: options.easing ?? 'linear',
    onBegin: options.onBegin ?? doNothing,
    onUpdate: options.onUpdate ?? doNothing,
    onComplete: () => {
      if (running.get(target) === animation) running.delete(target)
      active.delete(animation)
      options.onComplete?.()
    },
  })
  running.set(target, animation)
  active.add(animation)
}
