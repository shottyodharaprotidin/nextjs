"use client"
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { LanguageProvider } from '@/lib/LanguageContext'
import { HeaderDataProvider } from '@/lib/HeaderDataContext'

const ThemeContext = createContext({
  theme: 'skin-dark',
  setTheme: () => {},
})

export const useTheme = () => useContext(ThemeContext)

const ALLOWED_THEMES = ['light', 'skin-dark']

const ThemeProvider = ({ children }) => {
  const getInitialTheme = () => {
    if (typeof window === 'undefined') return 'skin-dark'
    const stored = window.localStorage.getItem('theme')
    return ALLOWED_THEMES.includes(stored) ? stored : 'skin-dark'
  }

  const [theme, setThemeState] = useState('skin-dark')

  useEffect(() => {
    // Only sync state — the inline script already set data-theme before paint
    const resolved = getInitialTheme()
    setThemeState(resolved)
  }, [])

  const setTheme = (nextTheme) => {
    const resolvedTheme = ALLOWED_THEMES.includes(nextTheme) ? nextTheme : 'skin-dark'
    setThemeState(resolvedTheme)

    if (typeof window !== 'undefined') {
      document.documentElement.setAttribute('data-theme', resolvedTheme)
      window.localStorage.setItem('theme', resolvedTheme)
      // Also persist in cookie so server can render correct theme without flash
      document.cookie = `theme=${resolvedTheme};path=/;max-age=31536000;SameSite=Lax`
    }
  }

  const value = useMemo(() => ({ theme, setTheme }), [theme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

const Providers = ({ children, initialLocale = 'bn', initialHeaderData = null }) => {
  return (
    <HeaderDataProvider initialHeaderData={initialHeaderData}>
      <LanguageProvider initialLocale={initialLocale}>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </LanguageProvider>
    </HeaderDataProvider>
  )
}

export default Providers