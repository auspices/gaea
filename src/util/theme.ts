import type { Theme } from '@auspices/iris'

export function readTheme(): Theme {
  const preference =
    localStorage.getItem('gaea.theme') ??
    localStorage.getItem('auspices.eos.scheme')
  return preference === 'dark' || preference === 'light' ? preference : 'system'
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.irisTheme
  else root.dataset.irisTheme = theme
}

export function saveTheme(theme: Theme) {
  localStorage.setItem('gaea.theme', theme)
  applyTheme(theme)
}
