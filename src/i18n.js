import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'
import ru from './locales/ru.js'

export default async function createI18n() {
  const instance = createInstance()
  await instance.use(initReactI18next).init({
    resources: { ru: structuredClone(ru) },
    lng: 'ru',
    fallbackLng: 'ru',
    supportedLngs: ['ru'],
    interpolation: { escapeValue: false },
  })
  return instance
}
