import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import renderApp from './renderApp.jsx'
import useAuthStore from '../src/stores/authStore.js'
import useChatStore from '../src/stores/chatStore.js'
import sendMessage from '../src/api/sendMessage.js'

const channels = [{ id: '1', name: 'general' }, { id: '2', name: 'random' }]

function mockApi(post) {
  const messages = []
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (options.method === 'POST') {
      const body = JSON.parse(options.body)
      if (post) return post(body, options)
      const message = { ...body, id: String(messages.length + 1) }
      messages.push(message)
      return Response.json(message)
    }
    return Response.json(url.endsWith('/channels') ? channels : [...messages])
  })
  return { messages, fetchMock, posts: () => fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST') }
}

async function openChat() {
  const app = renderApp()
  await screen.findByRole('button', { name: '# general' })
  return { ...app, user: userEvent.setup(), input: screen.getByLabelText('Новое сообщение') }
}

beforeEach(() => {
  useAuthStore.getState().setAuth({ token: 'test-token', username: 'admin' })
  useChatStore.getState().reset()
})

describe('Отправка и получение сообщений', () => {
  it('отправляет сообщение с автором, каналом и токеном и очищает поле', async () => {
    const api = mockApi()
    const { user, input } = await openChat()
    await user.type(input, '  Привет!  {Enter}')
    expect(await screen.findByText('Привет!')).toBeTruthy()
    await waitFor(() => expect(input.value).toBe(''))
    expect(api.posts()).toHaveLength(1)
    const [url, options] = api.posts()[0]
    expect(url).toBe('/api/v1/messages')
    expect(JSON.parse(options.body)).toEqual({ body: 'Привет!', channelId: '1', username: 'admin' })
    expect(options.headers.Authorization).toBe('Bearer test-token')
  })

  it('блокирует повторную отправку при медленном ответе', async () => {
    let finish
    const api = mockApi((body) => new Promise((resolve) => {
      finish = () => {
        const message = { ...body, id: 'slow' }
        api.messages.push(message)
        resolve(Response.json(message))
      }
    }))
    const { user, input } = await openChat()
    await user.type(input, 'Медленный запрос')
    const button = screen.getByRole('button', { name: 'Отправить' })
    await user.click(button)
    expect(button.disabled).toBe(true)
    expect(input.value).toBe('Медленный запрос')
    await user.click(button)
    expect(api.posts()).toHaveLength(1)
    await act(async () => finish())
    expect(await screen.findByText('Медленный запрос')).toBeTruthy()
    await waitFor(() => expect(input.value).toBe(''))
  })

  it.each(['socket-first', 'response-first'])('не дублирует POST и newMessage: %s', async (order) => {
    let finish
    const message = { id: 'same-id', body: 'Без дубля', channelId: '1', username: 'admin' }
    const api = mockApi(() => new Promise((resolve) => { finish = () => resolve(Response.json(message)) }))
    const { user, input, socket, queryClient } = await openChat()
    await user.type(input, 'Без дубля{Enter}')
    api.messages.push(message)
    if (order === 'socket-first') {
      await act(async () => socket.emit('newMessage', message))
      await screen.findByText('Без дубля')
    }
    await act(async () => finish())
    if (order === 'response-first') {
      await act(async () => socket.emit('newMessage', message))
    }
    await waitFor(() => expect(input.value).toBe(''))
    expect(screen.getAllByText('Без дубля')).toHaveLength(1)
    expect(queryClient.getQueryData(['chat', 'test-token', 'messages'])).toEqual([message])
  })

  it('получает сообщения другого пользователя и учитывает канал', async () => {
    const api = mockApi()
    const { socket, user } = await openChat()
    const general = { id: 'other-1', body: 'От другого пользователя', channelId: '1', username: 'alice' }
    const random = { id: 'other-2', body: 'Другой канал', channelId: '2', username: 'alice' }
    api.messages.push(general, random)
    await act(async () => {
      socket.emit('newMessage', general)
      socket.emit('newMessage', random)
    })
    expect(await screen.findByText('От другого пользователя')).toBeTruthy()
    expect(screen.queryByText('Другой канал')).toBeNull()
    await user.click(screen.getByRole('button', { name: '# random' }))
    expect(screen.getByText('Другой канал')).toBeTruthy()
  })

  it.each([
    ['сети', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['сервера', () => Promise.resolve(Response.json({}, { status: 500 }))],
  ])('сохраняет текст при ошибке %s и не повторяет POST автоматически', async (_label, post) => {
    const api = mockApi(post)
    const { user, input } = await openChat()
    await user.type(input, 'Не потерять{Enter}')
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(input.value).toBe('Не потерять')
    expect(screen.getByRole('button', { name: 'Отправить' }).disabled).toBe(false)
    expect(api.posts()).toHaveLength(1)
  })

  it('сохраняет черновик при разрыве связи и загружает пропущенное после подключения', async () => {
    const api = mockApi()
    const { user, input, socket } = await openChat()
    await user.type(input, 'Черновик')
    await act(async () => {
      socket.connected = false
      socket.emit('disconnect')
    })
    expect(screen.getByRole('alert').textContent).toContain('Нет соединения')
    expect(screen.getByRole('button', { name: 'Отправить' }).disabled).toBe(true)
    api.messages.push({ id: 'missed', body: 'Пропущенное', channelId: '1', username: 'alice' })
    await act(async () => {
      socket.connected = true
      socket.emit('connect')
    })
    expect(await screen.findByText('Пропущенное')).toBeTruthy()
    expect(input.value).toBe('Черновик')
    expect(screen.getByRole('button', { name: 'Отправить' }).disabled).toBe(false)
  })

  it('сохраняет черновик, если загрузка после переподключения не удалась', async () => {
    const api = mockApi()
    const { user, input, socket } = await openChat()
    await user.type(input, 'Сохранить текст')
    api.fetchMock.mockResolvedValue(Response.json({}, { status: 500 }))
    await act(async () => socket.emit('connect'))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText('Новое сообщение').value).toBe('Сохранить текст')
  })

  it.each(['initial', 'reconnect'])('не теряет событие при незавершённой загрузке: %s', async (phase) => {
    const api = mockApi()
    const defaultFetch = api.fetchMock.getMockImplementation()
    let finishSnapshot
    const deferSnapshot = () => {
      let first = true
      api.fetchMock.mockImplementation((url, options) => {
        if (url.endsWith('/messages') && !options?.method && first) {
          first = false
          return new Promise((resolve) => { finishSnapshot = () => resolve(Response.json([])) })
        }
        return defaultFetch(url, options)
      })
    }
    if (phase === 'initial') deferSnapshot()
    const { socket, queryClient } = renderApp()
    if (phase === 'reconnect') {
      await screen.findByRole('button', { name: '# general' })
      deferSnapshot()
      await act(async () => socket.emit('connect'))
    }
    await waitFor(() => expect(typeof finishSnapshot).toBe('function'))
    const message = { id: 'during-fetch', body: 'Во время загрузки', channelId: '1', username: 'alice' }
    api.messages.push(message)
    await act(async () => socket.emit('newMessage', message))
    await screen.findByText('Во время загрузки')
    await act(async () => finishSnapshot())
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(screen.getAllByText('Во время загрузки')).toHaveLength(1)
    expect(queryClient.getQueryData(['chat', 'test-token', 'messages'])).toEqual([message])
  })

  it('при 401 на отправке очищает авторизацию и кеш', async () => {
    mockApi(() => Promise.resolve(Response.json({}, { status: 401 })))
    const { user, input, queryClient } = await openChat()
    await user.type(input, 'Запрос с истёкшим токеном{Enter}')
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(useAuthStore.getState().token).toBeNull()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  })

  it('удаляет только свои обработчики и не закрывает внешний сокет', async () => {
    mockApi()
    const { socket, unmount } = await openChat()
    const external = vi.fn()
    socket.on('newMessage', external)
    expect(socket.listenerCount('newMessage')).toBe(2)
    unmount()
    expect(socket.listenerCount('newMessage')).toBe(1)
    expect(socket.listenerCount('connect')).toBe(0)
    expect(socket.listenerCount('disconnect')).toBe(0)
    expect(socket.listenerCount('connect_error')).toBe(0)
    expect(socket.connected).toBe(true)
  })

  it('не восстанавливает кеш ответом отправки после выхода', async () => {
    let finish
    mockApi((body) => new Promise((resolve) => { finish = () => resolve(Response.json({ ...body, id: 'late' })) }))
    const { user, input, queryClient } = await openChat()
    await user.type(input, 'Поздний ответ{Enter}')
    await user.click(screen.getByRole('button', { name: 'Выйти' }))
    await act(async () => finish())
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Войти' })).toBeTruthy()
  })

  it('прерывает зависший POST через 15 секунд', async () => {
    vi.useFakeTimers()
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    }))
    try {
      const result = sendMessage({ body: 'Текст', channelId: '1', username: 'admin' }, 'test-token')
      const assertion = expect(result).rejects.toMatchObject({ code: 'messageUnconfirmed' })
      await vi.advanceTimersByTimeAsync(15000)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })
})
