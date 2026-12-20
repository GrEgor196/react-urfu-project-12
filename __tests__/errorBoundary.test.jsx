import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { I18nextProvider } from 'react-i18next'
import createI18n from '../src/i18n.js'
import ErrorBoundary from '../src/components/ErrorBoundary.jsx'
import { reportUnexpectedError } from '../src/monitoring.js'

vi.mock('../src/monitoring.js', () => ({ reportUnexpectedError: vi.fn() }))

afterEach(cleanup)

describe('Экран ошибки React', () => {
  it('показывает русский экран восстановления и сообщает об ошибке один раз', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('Private implementation details')
    function Broken() { throw error }
    const i18n = await createI18n()
    render(
      <I18nextProvider i18n={i18n}>
        <MantineProvider env="test">
          <ErrorBoundary><Broken /></ErrorBoundary>
        </MantineProvider>
      </I18nextProvider>,
    )
    expect(screen.getByRole('heading', { name: 'Не удалось отобразить приложение' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Перезагрузить страницу' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'На главную' }).getAttribute('href')).toBe('/')
    expect(screen.queryByText(error.message)).toBeNull()
    expect(reportUnexpectedError).toHaveBeenCalledExactlyOnceWith(error, { area: 'react' })
  })

  it('обычные компоненты отображаются без изменений', () => {
    reportUnexpectedError.mockClear()
    render(<ErrorBoundary><p>Working application</p></ErrorBoundary>)
    expect(screen.getByText('Working application')).toBeTruthy()
    expect(reportUnexpectedError).not.toHaveBeenCalled()
  })
})
