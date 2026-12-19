import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router'
import App from '../src/App.jsx'
import useAuthStore from '../src/stores/authStore.js'
import login from '../src/api/login.js'

const renderApp = (path = '/') => render(
  <MantineProvider env="test">
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  </MantineProvider>,
)

const fillLogin = async (user, password = 'admin') => {
  await user.type(screen.getByLabelText(/Имя пользователя/), 'admin')
  await user.type(screen.getByLabelText(/^Пароль/), password)
}

beforeEach(() => {
  useAuthStore.getState().clearAuth()
  localStorage.clear()
})

afterEach(cleanup)

describe('Авторизация', () => {
  it('перенаправляет с главной на форму входа без токена', async () => {
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Hexlet Chat' })).toBeNull()
  })

  it('входит, сохраняет сессию без пароля и блокирует повторную отправку', async () => {
    const user = userEvent.setup()
    let resolveRequest
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((resolve) => {
      resolveRequest = resolve
    }))
    renderApp('/login')
    await fillLogin(user)
    const submit = screen.getByRole('button', { name: 'Войти' })
    await user.click(submit)
    expect(submit.disabled).toBe(true)
    await user.click(submit)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin' }),
    })
    await act(async () => resolveRequest(Response.json({ token: 'test-token', username: 'admin' })))
    expect(await screen.findByRole('heading', { name: 'Hexlet Chat' })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('hexlet-chat-auth')).state).toEqual({
      token: 'test-token', username: 'admin',
    })
  })

  it('показывает ошибку 401 и позволяет повторить вход', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({}, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ token: 'test-token', username: 'admin' }))
    renderApp('/login')
    await fillLogin(user, 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Войти' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Неверные имя пользователя или пароль')
    expect(useAuthStore.getState().token).toBeNull()
    expect(screen.getByRole('button', { name: 'Войти' }).disabled).toBe(false)
    await user.clear(screen.getByLabelText(/^Пароль/))
    await user.type(screen.getByLabelText(/^Пароль/), 'admin')
    await user.click(screen.getByRole('button', { name: 'Войти' }))
    expect(await screen.findByRole('heading', { name: 'Hexlet Chat' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('восстанавливает сессию из localStorage и закрывает доступ после выхода', async () => {
    localStorage.setItem('hexlet-chat-auth', JSON.stringify({
      state: { token: 'saved-token', username: 'admin' }, version: 0,
    }))
    await useAuthStore.persist.rehydrate()
    const user = userEvent.setup()
    renderApp()
    expect(screen.getByRole('heading', { name: 'Hexlet Chat' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Выйти' }))
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('hexlet-chat-auth')).state.token).toBeNull()
  })

  it('сохраняет доступ к странице 404 без токена', () => {
    renderApp('/unknown')
    expect(screen.getByRole('heading', { name: /404/ })).toBeTruthy()
  })

  it.each([
    ['сети', () => Promise.reject(new TypeError('Failed to fetch')), /Ошибка сети/],
    ['сервера', () => Promise.resolve(Response.json({}, { status: 500 })), /Не удалось войти/],
  ])('показывает ошибку %s и разблокирует форму', async (_name, response, message) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(response)
    const user = userEvent.setup()
    renderApp('/login')
    await fillLogin(user)
    await user.click(screen.getByRole('button', { name: 'Войти' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(message)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Войти' }).disabled).toBe(false))
    expect(useAuthStore.getState().token).toBeNull()
  })

  it.each([
    { token: '', username: 'admin' },
    { username: 'admin' },
    null,
  ])('не принимает некорректный успешный ответ: %j', async (data) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(data))
    await expect(login({ username: 'admin', password: 'admin' })).rejects.toThrow('Не удалось войти')
  })
})
