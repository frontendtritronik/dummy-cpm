import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'

import { en } from './locales/en'
import { id } from './locales/id'

export const defaultNS = 'translation'

const resources = {
  en: {
    translation: en,
  } as const,
  id: {
    translation: id,
  } as const,
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: resources,
    defaultNS,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    returnNull: false,
    load: 'languageOnly',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  })
