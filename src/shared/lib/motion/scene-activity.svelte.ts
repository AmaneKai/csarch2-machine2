/** Whether a scene is still playing its moves. The stage shows it so people know when to look. */
let playing = $state(false)
let timer: ReturnType<typeof setTimeout> | undefined

export const isSceneAnimating = (): boolean => playing

/** Marks the scene as animating for `milliseconds`, or as finished when that is zero. */
export const markSceneAnimating = (milliseconds: number): void => {
  clearTimeout(timer)
  timer = undefined
  if (milliseconds <= 0) {
    playing = false
    return
  }
  playing = true
  timer = setTimeout(() => {
    playing = false
    timer = undefined
  }, milliseconds)
}
