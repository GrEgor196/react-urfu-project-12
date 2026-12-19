import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import renderApp from './renderApp.jsx'
import useAuthStore from '../src/stores/authStore.js'
import useChatStore from '../src/stores/chatStore.js'

function mockApi(mutation) {
  const state = {
    channels: [
      { id: '1', name: 'general', removable: false },
      { id: '2', name: 'random', removable: false },
      { id: '3', name: 'custom', removable: true },
    ],
    messages: [{ id: 'm1', channelId: '3', body: 'Сообщение удаляемого канала', username: 'admin' }],
  }
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (!options.method) return Response.json(url.endsWith('/channels') ? state.channels : state.messages)
    if (mutation) return mutation(url, options, state)
    const id = url.split('/').at(-1)
    const name = options.body && JSON.parse(options.body).name
    if (options.method === 'POST') {
      const channel = { id: '4', name, removable: true }
      state.channels.push(channel)
      return Response.json(channel)
    }
    if (options.method === 'PATCH') {
      const channel = state.channels.find((channel) => channel.id === id)
      channel.name = name
      return Response.json(channel)
    }
    state.channels = state.channels.filter((channel) => channel.id !== id)
    state.messages = state.messages.filter((message) => message.channelId !== id)
    return Response.json({ id })
  })
  return { state, fetchMock, mutations: () => fetchMock.mock.calls.filter(([, options]) => options?.method) }
}

async function openChat() {
  const app = renderApp()
  await screen.findByRole('button', { name: '# general' })
  return { ...app, user: userEvent.setup() }
}

async function openMenu(user, action) {
  await user.click(screen.getByRole('button', { name: 'Управление каналом custom' }))
  await user.click(await screen.findByRole('menuitem', { name: action }))
  return screen.findByRole('dialog')
}

beforeEach(() => {
  useAuthStore.getState().setAuth({ token: 'test-token', username: 'admin' })
  useChatStore.getState().reset()
})

describe('Управление каналами', () => {
  it('создаёт канал по Enter и переводит автора в него', async () => {
    const api = mockApi()
    const { user, queryClient } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    const input = await screen.findByLabelText(/Имя канала/)
    await waitFor(() => expect(document.activeElement).toBe(input))
    await user.type(input, '  new channel  {Enter}')
    const button = await screen.findByRole('button', { name: '# new channel' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(useChatStore.getState().currentChannelId).toBe('4')
    expect(api.mutations()).toHaveLength(1)
    expect(JSON.parse(api.mutations()[0][1].body)).toEqual({ name: 'new channel' })
    expect(api.mutations()[0][1].headers.Authorization).toBe('Bearer test-token')
    expect(queryClient.getQueryData(['chat', 'test-token', 'channels']).filter(({ id }) => id === '4')).toHaveLength(1)
  })

  it.each([
    ['ab', 'От 3 до 20 символов'],
    ['a'.repeat(21), 'От 3 до 20 символов'],
    ['   ', 'От 3 до 20 символов'],
    ['General', 'Канал с таким именем уже существует'],
  ])('не создаёт канал с некорректным именем: %j', async (name, error) => {
    const api = mockApi()
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    const input = await screen.findByLabelText(/Имя канала/)
    await user.type(input, `${name}{Enter}`)
    expect(await screen.findByText(error)).toBeTruthy()
    expect(api.mutations()).toHaveLength(0)
  })

  it.each(['abc', 'a'.repeat(20)])('принимает граничную длину: %s', async (name) => {
    mockApi()
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    await user.type(await screen.findByLabelText(/Имя канала/), `${name}{Enter}`)
    expect(await screen.findByRole('button', { name: `# ${name}` })).toBeTruthy()
  })

  it('не показывает управление защищёнными каналами', async () => {
    mockApi()
    await openChat()
    expect(screen.queryByRole('button', { name: 'Управление каналом general' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Управление каналом random' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Управление каналом custom' })).toBeTruthy()
  })

  it('возвращает фокус на кнопку меню после Escape без открытия модалки', async () => {
    mockApi()
    const { user } = await openChat()
    const trigger = screen.getByRole('button', { name: 'Управление каналом custom' })
    await user.click(trigger)
    await screen.findByRole('menuitem', { name: 'Переименовать' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('переименовывает по Enter с фокусом и выделением текущего имени', async () => {
    const api = mockApi()
    const { user } = await openChat()
    await openMenu(user, 'Переименовать')
    const input = screen.getByLabelText(/Имя канала/)
    await waitFor(() => expect(document.activeElement).toBe(input))
    expect(input.value).toBe('custom')
    expect(input.selectionStart).toBe(0)
    expect(input.selectionEnd).toBe(6)
    await user.clear(input)
    await user.type(input, 'renamed{Enter}')
    expect(await screen.findByRole('button', { name: '# renamed' })).toBeTruthy()
    expect(api.mutations()[0][1].method).toBe('PATCH')
    expect(useChatStore.getState().currentChannelId).toBe('1')
  })

  it('запрещает повторяющееся имя при переименовании, но разрешает своё', async () => {
    const api = mockApi()
    const { user } = await openChat()
    await openMenu(user, 'Переименовать')
    const input = screen.getByLabelText(/Имя канала/)
    await user.clear(input)
    await user.type(input, 'general{Enter}')
    expect(await screen.findByText('Канал с таким именем уже существует')).toBeTruthy()
    expect(api.mutations()).toHaveLength(0)
    await user.clear(input)
    await user.type(input, 'custom{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.mutations()).toHaveLength(1)
  })

  it('подтверждает удаление по Enter, очищает сообщения и возвращает в general', async () => {
    const api = mockApi()
    const { user, queryClient } = await openChat()
    await user.click(screen.getByRole('button', { name: '# custom' }))
    expect(screen.getByText('Сообщение удаляемого канала')).toBeTruthy()
    const dialog = await openMenu(user, 'Удалить')
    expect(api.mutations()).toHaveLength(0)
    const submit = within(dialog).getByRole('button', { name: 'Удалить' })
    await waitFor(() => expect(document.activeElement).toBe(submit))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByRole('button', { name: '# custom' })).toBeNull())
    expect(useChatStore.getState().currentChannelId).toBe('1')
    expect(queryClient.getQueryData(['chat', 'test-token', 'messages'])).toEqual([])
    expect(screen.queryByText('Сообщение удаляемого канала')).toBeNull()
    expect(api.mutations()[0][1].method).toBe('DELETE')
  })

  it('позволяет отменить удаление без запроса', async () => {
    const api = mockApi()
    const { user } = await openChat()
    const dialog = await openMenu(user, 'Удалить')
    await user.click(within(dialog).getByRole('button', { name: 'Отменить' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.mutations()).toHaveLength(0)
  })

  it('блокирует кнопки и закрытие окна во время запроса', async () => {
    let finish
    const api = mockApi((_url, options, state) => new Promise((resolve) => {
      finish = () => {
        const channel = { id: '4', name: JSON.parse(options.body).name, removable: true }
        state.channels.push(channel)
        resolve(Response.json(channel))
      }
    }))
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    await user.type(await screen.findByLabelText(/Имя канала/), 'new channel{Enter}')
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Сохранить' }).disabled).toBe(true)
    expect(within(dialog).getByRole('button', { name: 'Отменить' }).disabled).toBe(true)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(api.mutations()).toHaveLength(1)
    await act(async () => finish())
    await screen.findByRole('button', { name: '# new channel' })
  })

  it.each([
    ['сети', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['сервера', () => Promise.resolve(Response.json({}, { status: 500 }))],
  ])('сохраняет введённое имя при ошибке %s', async (_label, response) => {
    const api = mockApi(response)
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    await user.type(await screen.findByLabelText(/Имя канала/), 'new channel{Enter}')
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText(/Имя канала/).value).toBe('new channel')
    expect(screen.getByRole('button', { name: 'Сохранить' }).disabled).toBe(false)
    expect(api.mutations()).toHaveLength(1)
  })

  it('синхронизирует создание, переименование и удаление из другого клиента', async () => {
    const api = mockApi()
    const { socket, user, queryClient } = await openChat()
    const channel = { id: '4', name: 'remote', removable: true }
    api.state.channels.push(channel)
    await act(async () => socket.emit('newChannel', channel))
    await screen.findByRole('button', { name: '# remote' })
    expect(useChatStore.getState().currentChannelId).toBe('1')
    await user.click(screen.getByRole('button', { name: '# remote' }))
    const renamed = { ...channel, name: 'remote-renamed' }
    api.state.channels = api.state.channels.map((item) => item.id === channel.id ? renamed : item)
    await act(async () => socket.emit('renameChannel', renamed))
    await screen.findByRole('button', { name: '# remote-renamed' })
    expect(useChatStore.getState().currentChannelId).toBe('4')
    api.state.channels = api.state.channels.filter(({ id }) => id !== '4')
    await act(async () => socket.emit('removeChannel', { id: '4' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: '# remote-renamed' })).toBeNull())
    expect(useChatStore.getState().currentChannelId).toBe('1')
    expect(queryClient.getQueryData(['chat', 'test-token', 'channels'])).toHaveLength(3)
  })

  it('закрывает модалку, если другой клиент удалил её канал', async () => {
    const api = mockApi()
    const { socket, user } = await openChat()
    await openMenu(user, 'Переименовать')
    api.state.channels = api.state.channels.filter(({ id }) => id !== '3')
    await act(async () => socket.emit('removeChannel', { id: '3' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(useChatStore.getState().modal).toBeNull()
  })

  it('очищает сессию при 401 на мутации', async () => {
    mockApi(() => Promise.resolve(Response.json({}, { status: 401 })))
    const { user, queryClient } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    await user.type(await screen.findByLabelText(/Имя канала/), 'new channel{Enter}')
    expect(await screen.findByRole('heading', { name: 'Войти' })).toBeTruthy()
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(useChatStore.getState().modal).toBeNull()
  })

  it('снимает подписки каналов при размонтировании', async () => {
    mockApi()
    const { socket, unmount } = await openChat()
    for (const event of ['newChannel', 'renameChannel', 'removeChannel']) expect(socket.listenerCount(event)).toBe(1)
    unmount()
    for (const event of ['newChannel', 'renameChannel', 'removeChannel']) expect(socket.listenerCount(event)).toBe(0)
  })
})
