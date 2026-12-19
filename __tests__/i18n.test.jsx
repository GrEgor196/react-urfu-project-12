import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import createI18n from '../src/i18n.js'
import init from '../src/init.jsx'
import useAuthStore from '../src/stores/authStore.js'

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('Интернационализация', () => {
  it('выбирает ru независимо от языка браузера и сохранённой локали', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US')
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US', 'en'])
    localStorage.setItem('i18nextLng', 'en')
    const i18n = await createI18n()
    expect(i18n.language).toBe('ru')
    expect(i18n.resolvedLanguage).toBe('ru')
    expect(i18n.options.fallbackLng).toContain('ru')
    expect(i18n.services.languageDetector).toBeUndefined()
    expect(i18n.t('auth.login')).toBe('Войти')
  })

  it('создаёт независимые экземпляры и словари', async () => {
    const first = await createI18n()
    const second = await createI18n()
    first.addResource('ru', 'translation', 'app.name', 'Другое приложение')
    expect(first).not.toBe(second)
    expect(second.t('app.name')).toBe('Hexlet Chat')
  })

  it.each([
    [0, '0 сообщений'], [1, '1 сообщение'], [2, '2 сообщения'], [5, '5 сообщений'],
    [11, '11 сообщений'], [21, '21 сообщение'], [22, '22 сообщения'], [25, '25 сообщений'],
  ])('использует русские формы множественного числа: %s', async (count, text) => {
    const i18n = await createI18n()
    expect(i18n.t('messages.count', { count })).toBe(text)
  })

  it('подставляет пользовательский текст без перевода и сборки фразы в компоненте', async () => {
    const i18n = await createI18n()
    expect(i18n.t('channels.confirmRemove', { name: '<test> & канал' }))
      .toBe('Удалить канал «<test> & канал» и все его сообщения?')
    expect(i18n.t('channels.label', { name: 'custom channel' })).toBe('# custom channel')
  })

  it('init инициализирует провайдер и метаданные страницы до рендера', async () => {
    useAuthStore.getState().clearAuth()
    window.history.replaceState(null, '', '/login')
    document.documentElement.lang = 'en'
    document.title = 'Old title'
    const socket = { connected: false, on: vi.fn(), off: vi.fn() }
    const result = init(socket)
    expect(result).toBeInstanceOf(Promise)
    const app = await result
    expect(document.title).toBe('Hexlet Chat')
    expect(document.documentElement.lang).toBe('ru')
    app.props.i18n.addResource('ru', 'translation', 'auth.login', 'Тестовый вход')
    await createI18n()
    render(app)
    expect(await screen.findByRole('heading', { name: 'Тестовый вход' })).toBeTruthy()
    expect(socket.on).not.toHaveBeenCalledWith('newMessage', expect.any(Function))
    app.props.children.props.children.props.client.clear()
  })

  it('все статические ключи существуют, русский текст находится только в словаре', async () => {
    const i18n = await createI18n()
    const sourceDir = resolve('src')
    const entries = await readdir(sourceDir, { recursive: true, withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isFile() || !/\.jsx?$/.test(entry.name) || entry.parentPath.endsWith('/locales')) continue
      const source = await readFile(`${entry.parentPath}/${entry.name}`, 'utf8')
      expect(source, entry.name).not.toMatch(/\p{Script=Cyrillic}/u)
      for (const [, key] of source.matchAll(/\bt\(['"]([\w.]+)['"]/g)) {
        expect(i18n.exists(key, { count: 1 }), `${entry.name}: ${key}`).toBe(true)
      }
    }
  })
})
