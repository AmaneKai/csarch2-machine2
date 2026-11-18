export type ThemeChoice = 'light' | 'dark' | 'system'

const storageKey = 'machine2-theme'

const isChoice = (value: unknown): value is ThemeChoice =>
  value === 'light' || value === 'dark' || value === 'system'

export const readTheme = (): ThemeChoice => {
  try {
    const stored = localStorage.getItem(storageKey)
    return isChoice(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

export const applyTheme = (choice: ThemeChoice): void => {
  const root = document.documentElement
  if (choice === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
}

export const saveTheme = (choice: ThemeChoice): void => {
  applyTheme(choice)
  try {
    localStorage.setItem(storageKey, choice)
  } catch {
    return
  }
}

export const isDarkNow = (): boolean => {
  const forced = document.documentElement.getAttribute('data-theme')
  if (forced) return forced === 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}
