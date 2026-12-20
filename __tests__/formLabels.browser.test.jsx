import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { cleanup, render } from '@testing-library/react'
import init from '../src/init.jsx'

let queryClient

async function mountApp(path) {
  window.history.replaceState(null, '', path)
  const socket = { connected: true, on() {}, off() {} }
  const app = await init(socket)
  queryClient = app.props.children.props.children.props.client
  render(app)
}

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    if (url === '/api/v1/login' || url === '/api/v1/signup') {
      const { username } = JSON.parse(options.body)
      return Response.json({ username, token: 'test-token' })
    }
    return Response.json(url.endsWith('/channels')
      ? [{ id: '1', name: 'general', removable: false }]
      : [])
  })
})

afterEach(() => {
  cleanup()
  queryClient?.clear()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('Точные подписи полей в браузере', () => {
  it('позволяет войти через поле с точной подписью Пароль', async () => {
    await mountApp('/login')
    await userEvent.fill(page.getByLabelText('Ваш ник'), 'admin')
    await userEvent.fill(page.getByLabelText(/^Пароль$/), 'admin')
    expect(document.querySelector('input[name="password"]').required).toBe(true)
    await userEvent.click(page.getByRole('button', { name: 'Войти', exact: true }))
    await expect.element(page.getByRole('button', { name: 'Выйти' })).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: '+', exact: true }))
    await userEvent.fill(page.getByLabelText(/^Имя канала$/), 'new channel')
    expect(document.querySelector('input[name="name"]').value).toBe('new channel')
  })

  it('позволяет зарегистрироваться через поля с точными подписями', async () => {
    await mountApp('/signup')
    await userEvent.fill(page.getByLabelText('Имя пользователя', { exact: true }), 'newuser')
    await userEvent.fill(page.getByLabelText(/^Пароль$/), '123456')
    await userEvent.fill(page.getByLabelText(/^Подтвердите пароль$/), '123456')
    await userEvent.click(page.getByRole('button', { name: 'Зарегистрироваться' }))
    await expect.element(page.getByRole('button', { name: 'Выйти' })).toBeVisible()
  })
})
