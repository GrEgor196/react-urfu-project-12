import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import init from '../src/init.jsx'

const clients = new Set()

function createSocket() {
  const listeners = new Map()
  return {
    connected: true,
    disconnect: vi.fn(),
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(handler)
    },
    off(event, handler) { listeners.get(event)?.delete(handler) },
    emit(event, payload) { listeners.get(event)?.forEach((handler) => handler(payload)) },
    listenerCount(event) { return listeners.get(event)?.size ?? 0 },
  }
}

async function mountApp(path = '/', socket = createSocket()) {
  window.history.replaceState(null, '', path)
  const app = await init(socket)
  clients.add(app.props.children.props.children.props.client)
  return { ...render(app), socket, user: userEvent.setup() }
}

async function signIn(user, username = 'admin') {
  await user.type(await screen.findByLabelText(/^Ваш ник/), username)
  await user.type(screen.getByLabelText(/^Пароль/), 'admin')
  await user.click(screen.getByRole('button', { name: 'Войти', exact: true }))
  await screen.findByRole('button', { name: '# general', exact: true })
}

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (url === '/api/v1/login' || url === '/api/v1/signup') {
      const { username } = JSON.parse(options.body)
      return Response.json({ username, token: `token-${username}` })
    }
    return Response.json(url.endsWith('/channels') ? [
      { id: '1', name: 'general', removable: false },
      { id: '2', name: 'random', removable: false },
      { id: '3', name: 'custom', removable: true },
    ] : [])
  })
})

afterEach(() => {
  cleanup()
  clients.forEach((client) => client.clear())
  clients.clear()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

describe('Повторная инициализация приложения', () => {
  it('показывает форму регистрации с ожидаемыми подписями, проверяет поля и открывает чат', async () => {
    const { user } = await mountApp('/signup')
    expect(screen.getByRole('link', { name: 'Hexlet Chat' }).getAttribute('href')).toBe('/')
    const username = await screen.findByLabelText(/^Имя пользователя/)
    const password = screen.getByLabelText(/^Пароль/)
    const confirmation = screen.getByLabelText(/^Подтвердите пароль/)
    const submit = screen.getByRole('button', { name: 'Зарегистрироваться' })
    await user.type(username, 'ab')
    await user.type(password, '123')
    await user.type(confirmation, '456')
    await user.click(submit)
    expect(await screen.findByText('От 3 до 20 символов')).toBeTruthy()
    expect(screen.getByText('Не менее 6 символов')).toBeTruthy()
    expect(screen.getByText('Пароли должны совпадать')).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
    await user.clear(username)
    await user.type(username, 'newuser')
    await user.clear(password)
    await user.type(password, '123456')
    await user.clear(confirmation)
    await user.type(confirmation, '123456{Enter}')
    await screen.findByRole('button', { name: '# general' })
    expect(within(screen.getByRole('banner')).getByText('newuser')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Отправить' }).disabled).toBe(true)
  })

  it('показывает 404 с рабочей ссылкой на главную и формой входа для гостя', async () => {
    const { user } = await mountApp('/missing-page')
    expect(screen.getByRole('heading', { name: /404/ })).toBeTruthy()
    await user.click(screen.getByRole('link', { name: 'Hexlet Chat' }))
    expect(await screen.findByLabelText(/^Ваш ник/)).toBeTruthy()
    await user.click(screen.getByRole('link', { name: 'Регистрация' }))
    expect(await screen.findByRole('heading', { name: 'Регистрация' })).toBeTruthy()
  })

  it('не переносит сессию, текущий канал, модалку и уведомления в следующий запуск', async () => {
    const first = await mountApp()
    await signIn(first.user)
    await first.user.click(screen.getByRole('button', { name: '# random' }))
    await first.user.click(screen.getByRole('button', { name: '+', exact: true }))
    await screen.findByRole('dialog', { name: 'Добавить канал' })
    await act(async () => { first.socket.connected = false; first.socket.emit('disconnect') })
    await screen.findByText('Ошибка соединения')
    first.unmount()
    localStorage.clear()

    const second = await mountApp()
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull()
    expect(screen.queryByText('Ошибка соединения')).toBeNull()
    await signIn(second.user, 'another')
    expect(screen.getByRole('button', { name: '# general' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('Ошибка соединения')).toBeNull()
    for (const event of ['connect', 'disconnect', 'connect_error', 'newMessage', 'newChannel', 'renameChannel', 'removeChannel']) {
      expect(first.socket.listenerCount(event)).toBe(0)
    }
    expect(first.socket.disconnect).not.toHaveBeenCalled()
  })

  it('восстанавливает сохранённый вход и не восстанавливает его после выхода', async () => {
    const first = await mountApp()
    await signIn(first.user)
    first.unmount()

    const second = await mountApp()
    await screen.findByRole('button', { name: '# general' })
    expect(screen.getByRole('button', { name: 'Выйти' })).toBeTruthy()
    await second.user.click(screen.getByRole('button', { name: 'Выйти' }))
    await screen.findByRole('heading', { name: 'Войти' })
    second.unmount()

    await mountApp()
    expect(await screen.findByLabelText(/^Ваш ник/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull()
  })

  it('не заменяет новый вход поздним ответом из размонтированного приложения', async () => {
    let resolveOldLogin
    const defaultFetch = fetch.getMockImplementation()
    fetch.mockImplementation((url, options) => {
      if (url === '/api/v1/login' && JSON.parse(options.body).username === 'olduser') {
        return new Promise((resolve) => { resolveOldLogin = resolve })
      }
      return defaultFetch(url, options)
    })
    const first = await mountApp()
    await first.user.type(await screen.findByLabelText(/^Ваш ник/), 'olduser')
    await first.user.type(screen.getByLabelText(/^Пароль/), 'admin')
    await first.user.click(screen.getByRole('button', { name: 'Войти', exact: true }))
    await waitFor(() => expect(resolveOldLogin).toBeTypeOf('function'))
    first.unmount()

    const second = await mountApp()
    await signIn(second.user, 'newuser')
    await act(async () => resolveOldLogin(Response.json({ username: 'olduser', token: 'old-token' })))
    second.unmount()
    await mountApp()
    await screen.findByRole('button', { name: '# general' })
    expect(within(screen.getByRole('banner')).getByText('newuser')).toBeTruthy()
    expect(screen.queryByText('olduser')).toBeNull()
  })

  it.each(['message', 'channel'])('поздний 401 операции %s старого приложения не сбрасывает новую сессию', async (operation) => {
    let resolveOldRequest
    const defaultFetch = fetch.getMockImplementation()
    fetch.mockImplementation((url, options) => {
      if (options?.method === 'POST' && url === `/api/v1/${operation === 'message' ? 'messages' : 'channels'}`) {
        return new Promise((resolve) => { resolveOldRequest = resolve })
      }
      return defaultFetch(url, options)
    })
    const first = await mountApp()
    await signIn(first.user, 'olduser')
    if (operation === 'message') {
      await first.user.type(screen.getByLabelText('Новое сообщение'), 'Late message{Enter}')
    } else {
      await first.user.click(screen.getByRole('button', { name: '+', exact: true }))
      await first.user.type(await screen.findByLabelText(/^Имя канала/), 'Late channel{Enter}')
    }
    await waitFor(() => expect(resolveOldRequest).toBeTypeOf('function'))
    first.unmount()
    localStorage.clear()

    const second = await mountApp()
    await signIn(second.user, 'newuser')
    await act(async () => resolveOldRequest(Response.json({}, { status: 401 })))
    second.unmount()
    await mountApp()
    await screen.findByRole('button', { name: '# general' })
    expect(within(screen.getByRole('banner')).getByText('newuser')).toBeTruthy()
  })
})
