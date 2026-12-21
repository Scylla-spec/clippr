export type ThemeMode = 'light' | 'dark' | 'system'

const THEME_STORAGE_KEY = 'infinity_theme'

export function getStoredTheme(): ThemeMode {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (value === 'light' || value === 'dark' || value === 'system') return value
  } catch {
    // Ignore storage errors (e.g. private browsing or test environments).
  }
  return 'light'
}

export function applyTheme(mode: ThemeMode): void {
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark)

  document.documentElement.classList.toggle('dark', isDark)
}

export function setTheme(mode: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode)
  } catch {
    // Ignore storage errors.
  }
  applyTheme(mode)
}

export function initTheme(): void {
  applyTheme(getStoredTheme())
}
