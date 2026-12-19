import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import renderApp from './renderApp.jsx'
import useAuthStore from '../src/stores/authStore.js'
import useChatStore from '../src/stores/chatStore.js'

const channels = [
  { id: '2', name: 'random' },
  { id: '1', name: 'general' },
  { id: '3', name: 'empty' },
]
const messages = [
  { id: '1', channelId: '1', username: 'admin', body: 'Привет из general' },
  { id: '2', channelId: '2', username: 'alice', body: 'Привет из random' },
]

const mockChat = () => vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
  Promise.resolve(Response.json(url.endsWith('/channels') ? channels : messages)))

beforeEach(() => {
  useAuthStore.getState().setAuth({ token: 'test-token', username: 'admin' })
  useChatStore.getState().reset()
})

describe('Инициализация чата', () => {
  it('загружает данные с Bearer-токеном и показывает general по умолчанию', async () => {
    const fetchMock = mockChat()
    const { queryClient } = renderApp()
    expect(await screen.findByText('Привет из general')).toBeTruthy()
    expect(screen.queryByText('Привет из random')).toBeNull()
    expect((await screen.findByRole('button', { name: '# general' })).getAttribute('aria-pressed')).toBe('true')
    expect(useChatStore.getState().currentChannelId).toBe('1')
    for (const resource of ['channels', 'messages']) {
      expect(fetchMock).toHaveBeenCalledWith(`/api/v1/${resource}`, {
        headers: { Authorization: 'Bearer test-token' },
        signal: expect.any(AbortSignal),
      })
    }
    expect(queryClient.getQueryData(['chat', 'test-token', 'channels'])).toEqual(channels)
    expect(queryClient.getQueryData(['chat', 'test-token', 'messages'])).toEqual(messages)
  })

  it('переключает канал и фильтрует сообщения без новых запросов', async () => {
    const user = userEvent.setup()
    const fetchMock = mockChat()
    renderApp()
    await screen.findByText('Привет из general')
    await user.click(screen.getByRole('button', { name: '# random' }))
    expect(screen.getByText('Привет из random')).toBeTruthy()
    expect(screen.queryByText('Привет из general')).toBeNull()
    expect(useChatStore.getState().currentChannelId).toBe('2')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await user.click(screen.getByRole('button', { name: '# empty' }))
    expect(screen.getByText('В этом канале пока нет сообщений')).toBeTruthy()
  })

  it('показывает индикатор до завершения обоих запросов', async () => {
    let resolveMessages
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => url.endsWith('/channels')
      ? Promise.resolve(Response.json(channels))
      : new Promise((resolve) => { resolveMessages = resolve }))
    renderApp()
    expect(screen.getByRole('status', { name: 'Загрузка чата' })).toBeTruthy()
    await act(async () => resolveMessages(Response.json(messages)))
    expect(await screen.findByText('Привет из general')).toBeTruthy()
    expect(screen.queryByRole('status', { name: 'Загрузка чата' })).toBeNull()
  })

  it.each(['channels', 'messages'])('повторяет неудачный запрос %s', async (resource) => {
    const user = userEvent.setup()
    let failed = false
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (url.endsWith(`/${resource}`) && !failed) {
        failed = true
        return Promise.resolve(Response.json({}, { status: 500 }))
      }
      return Promise.resolve(Response.json(url.endsWith('/channels') ? channels : messages))
    })
    renderApp()
    expect(await screen.findByRole('alert')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByText('Привет из general')).toBeTruthy()
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith(`/${resource}`))).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it.each(['channels', 'messages'])('очищает сессию и кеш при 401 на %s', async (resource) => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => Promise.resolve(
      url.endsWith(`/${resource}`)
        ? Response.json({}, { status: 401 })
        : Response.json(url.endsWith('/channels') ? channels : messages),
    ))
    const { queryClient } = renderApp()
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(useAuthStore.getState().token).toBeNull()
    expect(useChatStore.getState().currentChannelId).toBeNull()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  })

  it('очищает кеш и текущий канал при выходе', async () => {
    const user = userEvent.setup()
    mockChat()
    const { queryClient } = renderApp()
    await screen.findByText('Привет из general')
    await user.click(screen.getByRole('button', { name: 'Выйти' }))
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(useChatStore.getState().currentChannelId).toBeNull()
  })

  it('показывает пустой чат без каналов и блокирует форму', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(Response.json([])))
    renderApp()
    expect(await screen.findByText('Каналов пока нет')).toBeTruthy()
    expect(screen.getByLabelText('Новое сообщение').disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Отправить' }).disabled).toBe(true)
  })

  it('выбирает первый канал, если general отсутствует', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => Promise.resolve(
      Response.json(url.endsWith('/channels') ? [channels[0]] : messages),
    ))
    renderApp()
    expect(await screen.findByText('Привет из random')).toBeTruthy()
    expect(useChatStore.getState().currentChannelId).toBe('2')
  })

  it('не отправляет пустые сообщения', async () => {
    const user = userEvent.setup()
    const fetchMock = mockChat()
    renderApp()
    await screen.findByText('Привет из general')
    const input = screen.getByLabelText('Новое сообщение')
    await user.type(input, '   {Enter}')
    expect(input.value).toBe('   ')
    expect(screen.getByRole('button', { name: 'Отправить' }).disabled).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const log = screen.getByRole('log', { name: 'Сообщения канала' })
    expect(within(log).queryByText('Черновик')).toBeNull()
  })

  it('не запрашивает данные чата без токена', async () => {
    useAuthStore.getState().clearAuth()
    const fetchMock = mockChat()
    renderApp()
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Войти' })).toBeTruthy())
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
