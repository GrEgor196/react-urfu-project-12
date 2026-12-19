import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { notifications, notificationsStore } from '@mantine/notifications'
import renderApp from './renderApp.jsx'
import useAuthStore from '../src/stores/authStore.js'
import useChatStore from '../src/stores/chatStore.js'

const loadError = 'Не удалось загрузить данные. Попробуйте ещё раз.'
const connectionError = 'Соединение потеряно. Проверьте подключение к сети.'

function mockApi(mutation) {
  const state = {
    channels: [{ id: '1', name: 'general', removable: false }, { id: '2', name: 'custom', removable: true }],
    messages: [],
  }
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (!options.method) return Response.json(url.endsWith('/channels') ? state.channels : state.messages)
    if (mutation) return mutation(url, options)
    if (options.method === 'POST') {
      const channel = { id: '3', name: JSON.parse(options.body).name, removable: true }
      state.channels.push(channel)
      return Response.json(channel)
    }
    if (options.method === 'PATCH') {
      const channel = { ...state.channels[1], name: JSON.parse(options.body).name }
      state.channels[1] = channel
      return Response.json(channel)
    }
    state.channels = state.channels.filter(({ id }) => id !== '2')
    return Response.json({ id: '2' })
  })
  return { state, fetchMock }
}

async function openChat() {
  const app = renderApp()
  await screen.findByRole('button', { name: '# general' })
  return { ...app, user: userEvent.setup() }
}

const toasts = () => notificationsStore.getState().notifications

beforeEach(() => {
  notifications.clean()
  useAuthStore.getState().setAuth({ token: 'test-token', username: 'admin' })
  useChatStore.getState().reset()
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  vi.spyOn(notifications, 'show')
})

describe('Уведомления', () => {
  it('показывает один toast для двух параллельных ошибок загрузки', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}, { status: 500 }))
    const { queryClient } = renderApp()
    expect(await screen.findByText(loadError)).toBeTruthy()
    await waitFor(() => expect(queryClient.isFetching()).toBe(0))
    expect(toasts()).toHaveLength(1)
    expect(notifications.show).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('status', { name: 'Уведомление' })).toHaveLength(1)
    await act(async () => queryClient.refetchQueries())
    expect(notifications.show).toHaveBeenCalledTimes(1)
  })

  it('убирает ошибку после успешной загрузки и сообщает о следующей новой ошибке', async () => {
    const api = mockApi()
    const defaultFetch = api.fetchMock.getMockImplementation()
    api.fetchMock.mockResolvedValue(Response.json({}, { status: 500 }))
    const { queryClient } = renderApp()
    await screen.findByText(loadError)
    api.fetchMock.mockImplementation(defaultFetch)
    await act(async () => queryClient.refetchQueries())
    await screen.findByRole('button', { name: '# general' })
    await waitFor(() => expect(toasts()).toHaveLength(0))
    api.fetchMock.mockResolvedValue(Response.json({}, { status: 500 }))
    await act(async () => queryClient.refetchQueries())
    await waitFor(() => expect(notifications.show).toHaveBeenCalledTimes(2))
  })

  it('уведомляет об ошибке фоновой загрузки и оставляет чат доступным', async () => {
    const api = mockApi()
    const { queryClient } = await openChat()
    api.fetchMock.mockResolvedValue(Response.json({}, { status: 500 }))
    await act(async () => queryClient.refetchQueries())
    expect(await screen.findByText(loadError)).toBeTruthy()
    expect(screen.getByLabelText('Новое сообщение')).toBeTruthy()
  })

  it('не показывает общую ошибку загрузки при 401', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}, { status: 401 }))
    renderApp()
    await screen.findByRole('heading', { name: 'Войти' })
    expect(toasts()).toHaveLength(0)
    expect(notifications.show).not.toHaveBeenCalled()
  })

  it('один раз сообщает о потере сокета и убирает toast после восстановления', async () => {
    mockApi()
    const { socket } = await openChat()
    await act(async () => {
      socket.connected = false
      socket.emit('disconnect')
      socket.emit('connect_error')
      socket.emit('connect_error')
    })
    expect(await screen.findByText(connectionError)).toBeTruthy()
    expect(notifications.show).toHaveBeenCalledTimes(1)
    expect(toasts()[0].autoClose).toBe(false)
    await act(async () => { socket.connected = true; socket.emit('connect') })
    await waitFor(() => expect(toasts()).toHaveLength(0))
    await act(async () => { socket.connected = false; socket.emit('disconnect') })
    expect(notifications.show).toHaveBeenCalledTimes(2)
  })

  it('показывает отсутствие сети гостю и закрывает уведомление при online', async () => {
    useAuthStore.getState().clearAuth()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderApp('/login')
    expect(await screen.findByText(connectionError)).toBeTruthy()
    await act(async () => window.dispatchEvent(new Event('offline')))
    expect(notifications.show).toHaveBeenCalledTimes(1)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    await act(async () => window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(toasts()).toHaveLength(0))
  })

  it('позволяет закрыть toast и не повторяет его до восстановления связи', async () => {
    mockApi()
    const { socket, user } = await openChat()
    await act(async () => { socket.connected = false; socket.emit('disconnect') })
    const toast = await screen.findByRole('status', { name: 'Уведомление' })
    await user.click(within(toast).getByRole('button', { name: 'Закрыть уведомление' }))
    await waitFor(() => expect(toasts()).toHaveLength(0))
    await act(async () => socket.emit('connect_error'))
    expect(toasts()).toHaveLength(0)
    expect(notifications.show).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['add', 'Канал создан'], ['rename', 'Канал переименован'], ['remove', 'Канал удалён'],
  ])('показывает успех операции %s один раз без дублирования событием сокета', async (type, message) => {
    const api = mockApi()
    const { user, socket } = await openChat()
    if (type === 'add') {
      await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    } else {
      await user.click(screen.getByRole('button', { name: 'Управление каналом custom' }))
      await user.click(await screen.findByRole('menuitem', { name: type === 'rename' ? 'Переименовать' : 'Удалить' }))
    }
    const dialog = await screen.findByRole('dialog')
    expect(notifications.show).not.toHaveBeenCalled()
    if (type !== 'remove') {
      const input = within(dialog).getByLabelText(/Имя канала/)
      await user.clear(input)
      await user.type(input, 'new name')
    }
    await user.click(within(dialog).getByRole('button', { name: type === 'remove' ? 'Удалить' : 'Сохранить' }))
    expect(await screen.findByText(message)).toBeTruthy()
    expect(notifications.show).toHaveBeenCalledTimes(1)
    const event = { add: 'newChannel', rename: 'renameChannel', remove: 'removeChannel' }[type]
    const payload = type === 'remove' ? { id: '2' } : api.state.channels.at(-1)
    await act(async () => socket.emit(event, payload))
    expect(notifications.show).toHaveBeenCalledTimes(1)
  })

  it('не показывает успех при ошибке операции или отмене', async () => {
    mockApi(() => Promise.resolve(Response.json({}, { status: 500 })))
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    let dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Отменить' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(notifications.show).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Имя канала/), 'new name{Enter}')
    await screen.findByRole('alert')
    expect(notifications.show).not.toHaveBeenCalled()
  })

  it('не показывает успех для каналов, изменённых другим пользователем', async () => {
    const api = mockApi()
    const { socket } = await openChat()
    const channel = { id: '4', name: 'remote', removable: true }
    api.state.channels.push(channel)
    await act(async () => socket.emit('newChannel', channel))
    await screen.findByRole('button', { name: '# remote' })
    expect(notifications.show).not.toHaveBeenCalled()
  })

  it('очищает уведомления при выходе и снимает обработчики', async () => {
    mockApi()
    const { socket, user, unmount } = await openChat()
    await act(async () => { socket.connected = false; socket.emit('disconnect') })
    await screen.findByText(connectionError)
    await user.click(screen.getByRole('button', { name: 'Выйти' }))
    await screen.findByRole('heading', { name: 'Войти' })
    expect(toasts()).toHaveLength(0)
    unmount()
    expect(socket.listenerCount('connect')).toBe(0)
    expect(socket.listenerCount('disconnect')).toBe(0)
    expect(socket.listenerCount('connect_error')).toBe(0)
    await act(async () => window.dispatchEvent(new Event('offline')))
    expect(toasts()).toHaveLength(0)
  })
})
