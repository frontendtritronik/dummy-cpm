import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type ThemeMode = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'cpm-ui-theme'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function parseStoredTheme(value: string | null | undefined): ThemeMode {
  return value === 'dark' ? 'dark' : 'light'
}

export function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light'
  try {
    return parseStoredTheme(window.localStorage?.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'light'
  }
}

export function applyDocumentTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.dataset.theme = theme
  root.style.colorScheme = theme
}

export function ThemeProvider({
  children,
  defaultTheme,
}: Readonly<{
  children: ReactNode
  defaultTheme?: ThemeMode
}>) {
  const [theme, setTheme] = useState<ThemeMode>(
    () => defaultTheme ?? readStoredTheme(),
  )

  useEffect(() => {
    applyDocumentTheme(theme)
    try {
      window.localStorage?.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage quota/privacy failures; DOM class still reflects theme.
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider.')
  }
  return context
}
