export type ThemeName =
  | 'blush' | 'peach' | 'lemon' | 'mint' | 'sage'
  | 'sky' | 'aqua' | 'periwinkle' | 'lavender' | 'cocoa'
  | 'mono' | 'terminal' | 'code'

export interface Settings {
  theme: ThemeName
  mode: 'light' | 'dark'
  radius: number
  showSidebar: boolean
  showGutter: boolean
  showToolbar: boolean
  showMembers: boolean
  toolbarPosition: 'top' | 'bottom'
  revealAnimations: boolean
}

const KEY = 'synctext-settings'
const MINT_MIGRATION_KEY = 'synctext-mint-default-v1'

export const defaultSettings: Settings = {
  theme: 'mint',
  mode: 'dark',
  radius: 14,
  showSidebar: true,
  showGutter: true,
  showToolbar: true,
  showMembers: true,
  toolbarPosition: 'top',
  revealAnimations: true,
}

const VALID_THEMES: ThemeName[] = [
  'blush', 'peach', 'lemon', 'mint', 'sage',
  'sky', 'aqua', 'periwinkle', 'lavender', 'cocoa',
  'mono', 'terminal', 'code',
]

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...defaultSettings }
    const parsed = JSON.parse(raw)
    let theme = VALID_THEMES.includes(parsed.theme) ? parsed.theme : defaultSettings.theme
    // Existing installs saved the old "code" default; move them to mint once.
    if (!localStorage.getItem(MINT_MIGRATION_KEY)) {
      if (theme === 'code') theme = 'mint'
      localStorage.setItem(MINT_MIGRATION_KEY, '1')
    }
    const mode = parsed.mode === 'dark' || parsed.mode === 'light' ? parsed.mode : defaultSettings.mode
    return {
      theme,
      mode,
      radius: typeof parsed.radius === 'number' ? parsed.radius : defaultSettings.radius,
      showSidebar: parsed.showSidebar ?? defaultSettings.showSidebar,
      showGutter: parsed.showGutter ?? defaultSettings.showGutter,
      showToolbar: parsed.showToolbar ?? defaultSettings.showToolbar,
      showMembers: parsed.showMembers ?? defaultSettings.showMembers,
      toolbarPosition: parsed.toolbarPosition === 'bottom' ? 'bottom' : 'top',
      revealAnimations: parsed.revealAnimations ?? defaultSettings.revealAnimations,
    }
  } catch {
    return { ...defaultSettings }
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s))
  applySettings(s)
}

export function isLightMode(s: Settings): boolean {
  return s.mode === 'light'
}

export function applySettings(s: Settings) {
  const root = document.documentElement
  root.dataset.theme = s.theme
  root.dataset.mode = s.mode
  root.style.setProperty('--radius', `${s.radius}px`)
  root.classList.toggle('dark', s.mode === 'dark')
  root.classList.toggle('no-reveal', !s.revealAnimations)
}

export function getAlias(): string | null {
  return localStorage.getItem('synctext-alias')
}

export function setAlias(name: string) {
  localStorage.setItem('synctext-alias', name.trim())
}

export const VERSION = '2.6.0'
