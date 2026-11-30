export type ThemePreference = 'system' | 'light' | 'dark'

export function getThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem('theme')
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(pref: ThemePreference) {
  try {
    if (pref === 'system') localStorage.removeItem('theme')
    else localStorage.setItem('theme', pref)
  } catch {
    // storage unavailable (private mode); still apply for this page view
  }
  const dark =
    pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  // Switch instantly instead of fading every colour transition at once.
  const style = document.createElement('style')
  style.textContent = '*,*::before,*::after{transition:none!important}'
  document.head.append(style)
  document.documentElement.classList.toggle('dark', dark)
  requestAnimationFrame(() => requestAnimationFrame(() => style.remove()))
}

/** Keep "system" in sync when the OS switches between light and dark. */
export function watchSystemTheme() {
  const media = matchMedia('(prefers-color-scheme: dark)')
  const onChange = () => {
    if (getThemePreference() === 'system') applyTheme('system')
  }
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
