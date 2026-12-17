import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// Controllable i18n stub — each test sets `language` / `resolvedLanguage`.
const i18nState = {
  language: 'en',
  resolvedLanguage: 'en',
  changeLanguage: vi.fn(),
}

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: i18nState }),
}))

const { LanguageSelector } = await import('./language-selector')

describe('LanguageSelector — label reflects the resolved language', () => {
  it('shows ID for a regional Indonesian locale that resolves to id (regression: used to show EN)', () => {
    i18nState.language = 'id-ID'
    i18nState.resolvedLanguage = 'id'

    render(<LanguageSelector />)

    expect(screen.getByText('ID')).toBeTruthy()
    expect(screen.queryByText('EN')).toBeNull()
  })

  it('shows EN for english', () => {
    i18nState.language = 'en'
    i18nState.resolvedLanguage = 'en'

    render(<LanguageSelector />)

    expect(screen.getByText('EN')).toBeTruthy()
  })
})
