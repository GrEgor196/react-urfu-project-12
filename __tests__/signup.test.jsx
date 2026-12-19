import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import renderApp from './renderApp.jsx'
import useAuthStore from '../src/stores/authStore.js'
import useChatStore from '../src/stores/chatStore.js'
import signup from '../src/api/signup.js'

beforeEach(() => {
  useAuthStore.getState().clearAuth()
  useChatStore.getState().reset()
  localStorage.clear()
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => Promise.resolve(
    url === '/api/v1/signup'
      ? Response.json({ token: 'signup-token', username: 'newuser' }, { status: 201 })
      : Response.json([]),
  ))
})

async function openSignup() {
  const app = renderApp('/signup')
  await screen.findByRole('heading', { name: 'Регистрация' })
  return { ...app, user: userEvent.setup() }
}

async function fillForm(user, { username = 'newuser', password = '123456', confirmPassword = password } = {}) {
  if (username) await user.type(screen.getByLabelText(/Имя пользователя/), username)
  if (password) await user.type(screen.getByLabelText(/^Пароль/), password)
  if (confirmPassword) await user.type(screen.getByLabelText(/Подтвердите пароль/), confirmPassword)
}

describe('Регистрация', () => {
  it('переходит на регистрацию по ссылке со страницы входа', async () => {
    renderApp('/login')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('link', { name: 'Регистрация' }))
    expect(await screen.findByRole('heading', { name: 'Регистрация' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Уже есть аккаунт? Войти' }).getAttribute('href')).toBe('/login')
  })

  it('регистрирует по Enter, сохраняет сессию и открывает чат', async () => {
    const { user } = await openSignup()
    await fillForm(user, { username: ' newuser ', password: ' 12345 ' })
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Чат' })).toBeTruthy()
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/v1/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'newuser', password: ' 12345 ' }),
      signal: expect.any(AbortSignal),
    })
    expect(JSON.parse(localStorage.getItem('hexlet-chat-auth')).state).toEqual({ token: 'signup-token', username: 'newuser' })
    expect(screen.getByRole('button', { name: 'Выйти' })).toBeTruthy()
  })

  it.each([
    [{ username: '' }, 'От 3 до 20 символов'],
    [{ username: 'ab' }, 'От 3 до 20 символов'],
    [{ username: 'a'.repeat(21) }, 'От 3 до 20 символов'],
    [{ username: '   ' }, 'От 3 до 20 символов'],
    [{ password: '', confirmPassword: '' }, 'Не менее 6 символов'],
    [{ password: '12345' }, 'Не менее 6 символов'],
    [{ confirmPassword: '' }, 'Обязательное поле'],
    [{ confirmPassword: '654321' }, 'Пароли должны совпадать'],
  ])('не отправляет некорректные данные: %j', async (values, message) => {
    const { user } = await openSignup()
    await fillForm(user, values)
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
    expect(await screen.findByText(message)).toBeTruthy()
    expect(globalThis.fetch).not.toHaveBeenCalled()
    expect(useAuthStore.getState().token).toBeNull()
  })

  it.each(['abc', 'a'.repeat(20)])('принимает граничную длину имени и пароль из 6 символов: %s', async (username) => {
    const { user } = await openSignup()
    await fillForm(user, { username, password: '123456' })
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
    expect(await screen.findByRole('heading', { name: 'Чат' })).toBeTruthy()
  })

  it('показывает ошибку 409 у имени и позволяет повторить регистрацию', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({}, { status: 409 }))
    const { user } = await openSignup()
    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
    expect(await screen.findByText('Такой пользователь уже существует')).toBeTruthy()
    const username = screen.getByLabelText(/Имя пользователя/)
    expect(document.activeElement).toBe(username)
    expect(screen.getByLabelText(/^Пароль/).value).toBe('123456')
    expect(useAuthStore.getState().token).toBeNull()
    await user.clear(username)
    await user.type(username, 'another')
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
    expect(await screen.findByRole('heading', { name: 'Чат' })).toBeTruthy()
  })

  it('блокирует повторную отправку во время медленного запроса', async () => {
    let finish
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => url === '/api/v1/signup'
      ? new Promise((resolve) => { finish = () => resolve(Response.json({ token: 'signup-token', username: 'newuser' }, { status: 201 })) })
      : Promise.resolve(Response.json([])))
    const { user } = await openSignup()
    await fillForm(user)
    const button = screen.getByRole('button', { name: 'Зарегистрироваться' })
    await user.click(button)
    expect(button.disabled).toBe(true)
    expect(screen.getByLabelText(/^Пароль/).readOnly).toBe(true)
    await user.click(button)
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    await act(async () => finish())
    await screen.findByRole('heading', { name: 'Чат' })
  })

  it.each([
    ['сети', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['сервера', () => Promise.resolve(Response.json({}, { status: 500 }))],
  ])('показывает ошибку %s и сохраняет поля формы', async (_label, response) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(response)
    const { user } = await openSignup()
    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText(/Имя пользователя/).value).toBe('newuser')
    expect(screen.getByLabelText(/^Пароль/).value).toBe('123456')
    expect(screen.getByRole('button', { name: 'Зарегистрироваться' }).disabled).toBe(false)
    expect(useAuthStore.getState().token).toBeNull()
  })

  it('не авторизует поздним ответом после ухода со страницы регистрации', async () => {
    let finish
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((resolve) => {
      finish = () => resolve(Response.json({ token: 'late-token', username: 'newuser' }, { status: 201 }))
    }))
    const { user } = await openSignup()
    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }))
    await user.click(screen.getByRole('link', { name: 'Hexlet Chat' }))
    await screen.findByRole('heading', { name: 'Войти' })
    await act(async () => finish())
    expect(useAuthStore.getState().token).toBeNull()
    expect(screen.getByRole('heading', { name: 'Войти' })).toBeTruthy()
  })

  it.each([null, {}, { token: '', username: 'newuser' }])('не принимает некорректный успешный ответ: %j', async (data) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(data))
    await expect(signup({ username: 'newuser', password: '123456' })).rejects.toMatchObject({ code: 'signupInvalidResponse' })
  })
})

describe('Общий хедер', () => {
  it.each(['/login', '/signup', '/unknown'])('показывает гостю ссылку на главную без кнопки выхода: %s', async (path) => {
    renderApp(path)
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Hexlet Chat' }).getAttribute('href')).toBe('/')
    expect(within(header).queryByRole('button', { name: 'Выйти' })).toBeNull()
  })

  it.each(['/', '/login', '/signup', '/unknown'])('позволяет выйти с любой страницы и очищает сессию: %s', async (path) => {
    useAuthStore.getState().setAuth({ token: 'old-token', username: 'admin' })
    const { queryClient } = renderApp(path)
    queryClient.setQueryData(['old-session'], [{ id: 'private' }])
    const user = userEvent.setup()
    const header = screen.getByRole('banner')
    await user.click(within(header).getByRole('button', { name: 'Выйти' }))
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(useAuthStore.getState().token).toBeNull()
    expect(useChatStore.getState().currentChannelId).toBeNull()
    expect(useChatStore.getState().modal).toBeNull()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(JSON.parse(localStorage.getItem('hexlet-chat-auth')).state.token).toBeNull()
  })

  it('по ссылке в хедере открывает чат авторизованного пользователя', async () => {
    useAuthStore.getState().setAuth({ token: 'old-token', username: 'admin' })
    renderApp('/unknown')
    const user = userEvent.setup()
    await user.click(screen.getByRole('link', { name: 'Hexlet Chat' }))
    expect(await screen.findByRole('heading', { name: 'Чат' })).toBeTruthy()
  })

  it('поздний ответ формы входа не отменяет выход через хедер', async () => {
    useAuthStore.getState().setAuth({ token: 'old-token', username: 'admin' })
    let finish
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((resolve) => {
      finish = () => resolve(Response.json({ token: 'late-token', username: 'admin' }))
    }))
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Войти' })
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/Имя пользователя/), 'admin')
    await user.type(screen.getByLabelText(/^Пароль/), 'admin')
    await user.click(screen.getByRole('button', { name: 'Войти' }))
    await user.click(screen.getByRole('button', { name: 'Выйти' }))
    await act(async () => finish())
    expect(useAuthStore.getState().token).toBeNull()
    expect(screen.getByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Выйти' })).toBeNull()
  })
})
