export const timing = {
  blockLandMilliseconds: 500,
  blockLiftPixels: 28,
  enterStaggerSignAndExponentMilliseconds: 110,
  enterStaggerFractionMilliseconds: 30,
  blockLeaveMilliseconds: 350,
  leaveStaggerMilliseconds: 15,
  ringMilliseconds: 1100,
  ringDelayMilliseconds: 350,
  guideCardMilliseconds: 360,
  guideCardStaggerMilliseconds: 50,
  guideCardRisePixels: 6,
  workRowMilliseconds: 380,
  workRowStaggerMilliseconds: 35,
  workRowRisePixels: 8,
  captionMilliseconds: 250,
  cellPopMilliseconds: 320,
  dotPullMilliseconds: 700,
  stripShiftMilliseconds: 500,
  sweepStaggerMilliseconds: 40,
  pointSlideMilliseconds: 500,
  tickPulseMilliseconds: 200,
  chipFlashMilliseconds: 900,
  timelineFillMilliseconds: 700,
  playMilliseconds: 1500,
  reducedPlayMilliseconds: 900,
  stepMoveMilliseconds: 650,
  fastStepMoveMilliseconds: 380,
} as const

/** Returns whether the user or environment requests reduced motion. */
export const prefersReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Returns zero duration when reduced motion is active, or the supplied milliseconds. */
export const scaledDuration = (milliseconds: number): number =>
  prefersReducedMotion() ? 0 : milliseconds
