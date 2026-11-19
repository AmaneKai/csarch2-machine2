const storageKey = 'machine2.animation-speed'
export const minimumAnimationSpeed = 0.5
export const maximumAnimationSpeed = 2

const clamp = (value: number): number =>
  Math.min(maximumAnimationSpeed, Math.max(minimumAnimationSpeed, value))

const readStored = (): number => {
  try {
    const stored = Number(globalThis.localStorage?.getItem(storageKey))
    return Number.isFinite(stored) && stored > 0 ? clamp(stored) : 1
  } catch {
    return 1
  }
}

let speed = readStored()

/** 1 is the normal pace, 2 plays twice as fast, 0.5 half as fast. */
export const getAnimationSpeed = (): number => speed

export const setAnimationSpeed = (next: number): void => {
  speed = clamp(next)
  try {
    globalThis.localStorage?.setItem(storageKey, String(speed))
  } catch {
    // The slider still works for this visit when storage is blocked.
  }
}
