import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import cleanText from '../src/utils/cleanText.js'
import renderApp from './renderApp.jsx'
import useAuthStore from '../src/stores/authStore.js'
import useChatStore from '../src/stores/chatStore.js'
import sendMessage from '../src/api/sendMessage.js'
import mutateChannel from '../src/api/channels.js'

beforeEach(() => {
  useAuthStore.getState().setAuth({ token: 'test-token', username: 'admin' })
  useChatStore.getState().reset()
})

function mockApi({ foreignChannel = false, failMessage = false } = {}) {
  const state = {
    channels: [
      { id: '1', name: 'general', removable: false },
      { id: '2', name: foreignChannel ? 'fuck' : 'custom', removable: true },
    ],
    messages: [],
  }
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (!options.method) return Response.json(url.endsWith('/channels') ? state.channels : state.messages)
    const body = JSON.parse(options.body)
    if (url === '/api/v1/messages') {
      if (failMessage) throw new TypeError('Failed to fetch')
      const message = { ...body, id: 'm1' }
      state.messages.push(message)
      return Response.json(message)
    }
    const channel = { ...body, id: options.method === 'POST' ? '3' : '2', removable: true }
    if (options.method === 'POST') state.channels.push(channel)
    else state.channels = state.channels.map((item) => item.id === channel.id ? channel : item)
    return Response.json(channel)
  })
  return { state, fetchMock, mutations: () => fetchMock.mock.calls.filter(([, options]) => options?.method) }
}

async function openChat() {
  const app = renderApp()
  await screen.findByRole('button', { name: '# general' })
  return { ...app, user: userEvent.setup() }
}

describe('Фильтрация текста', () => {
  it('подключает русский и английский словари и учитывает пунктуацию', () => {
    expect(cleanText('SHIT! хуй?')).toBe('****! ***?')
    expect(cleanText('fuck, БЛЯДЬ.')).toBe('****, *****.')
  })

  it('сохраняет обычные слова, регистр, пробелы, переносы строк и символы', () => {
    const text = 'Привет, МИР! 🙂\n  assembly\tclassic class'
    expect(cleanText(text)).toBe(text)
    expect(cleanText('Hello\nshit\tworld!')).toBe('Hello\n****\tworld!')
  })

  it('повторная обработка уже очищенного текста не меняет результат', () => {
    const cleaned = cleanText('shit хуй')
    expect(cleanText(cleaned)).toBe(cleaned)
  })

  it('очищает тело POST, сохраняя автора и исходный объект', async () => {
    const message = { body: 'shit!', channelId: '1', username: 'fuck' }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) =>
      Response.json({ ...JSON.parse(options.body), id: 'm1' }))
    const result = await sendMessage(message, 'test-token')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ body: '****!', channelId: '1', username: 'fuck' })
    expect(message.body).toBe('shit!')
    expect(result.body).toBe('****!')
  })

  it.each(['add', 'rename'])('очищает имя в запросе канала: %s', async (type) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) =>
      Response.json({ ...JSON.parse(options.body), id: '3', removable: true }))
    await mutateChannel({ type, id: '3', name: 'хуй' }, 'test-token')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: '***' })
    expect(fetchMock.mock.calls[0][1].method).toBe(type === 'add' ? 'POST' : 'PATCH')
  })

  it('отправляет очищенное сообщение из формы и очищает поле после успеха', async () => {
    const api = mockApi()
    const { user } = await openChat()
    const input = screen.getByLabelText('Новое сообщение')
    await user.type(input, 'shit! хуй?{Enter}')
    expect(await screen.findByText('****! ***?')).toBeTruthy()
    await waitFor(() => expect(input.value).toBe(''))
    expect(JSON.parse(api.mutations()[0][1].body).body).toBe('****! ***?')
  })

  it('сохраняет исходный черновик при ошибке отправки', async () => {
    const api = mockApi({ failMessage: true })
    const { user } = await openChat()
    const input = screen.getByLabelText('Новое сообщение')
    await user.type(input, 'shit!{Enter}')
    await screen.findByRole('alert')
    expect(input.value).toBe('shit!')
    expect(JSON.parse(api.mutations()[0][1].body).body).toBe('****!')
  })

  it('фильтрует сообщения другого клиента из GET и сокета, сохраняя серверный кеш', async () => {
    const api = mockApi()
    api.state.messages.push({ id: 'get', body: 'shit!', channelId: '1', username: 'alice' })
    const { socket, queryClient } = await openChat()
    expect(await screen.findByText('****!')).toBeTruthy()
    const incoming = { id: 'socket', body: 'хуй?', channelId: '1', username: 'bob' }
    api.state.messages.push(incoming)
    await act(async () => socket.emit('newMessage', incoming))
    expect(await screen.findByText('***?')).toBeTruthy()
    expect(screen.queryByText('shit!')).toBeNull()
    expect(screen.queryByText('хуй?')).toBeNull()
    expect(queryClient.getQueryData(['chat', 'test-token', 'messages']).find(({ id }) => id === 'socket').body).toBe('хуй?')
  })

  it('фильтрует имя чужого канала в списке, заголовке, атрибутах и модалке', async () => {
    mockApi({ foreignChannel: true })
    const { user } = await openChat()
    const channel = screen.getByRole('button', { name: '# ****' })
    expect(channel.title).toBe('# ****')
    await user.click(channel)
    const title = screen.getByRole('heading', { name: '# ****' })
    expect(title.title).toBe('****')
    await user.click(screen.getByRole('button', { name: 'Управление каналом ****' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Переименовать' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByLabelText(/Имя канала/).value).toBe('****')
    await user.click(screen.getByRole('button', { name: 'Отменить' }))
    await user.click(screen.getByRole('button', { name: 'Управление каналом ****' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Удалить' }))
    expect(await screen.findByText('Удалить канал «****» и все его сообщения?')).toBeTruthy()
  })

  it('проверяет уникальность после фильтрации при создании', async () => {
    const api = mockApi({ foreignChannel: true })
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Добавить канал' }))
    const input = await screen.findByLabelText(/Имя канала/)
    await user.type(input, 'shit{Enter}')
    expect(await screen.findByText('Канал с таким именем уже существует')).toBeTruthy()
    expect(api.mutations()).toHaveLength(0)
    await user.clear(input)
    await user.type(input, 'хуй{Enter}')
    expect(await screen.findByRole('button', { name: '# ***' })).toBeTruthy()
    expect(useChatStore.getState().currentChannelId).toBe('3')
    expect(JSON.parse(api.mutations()[0][1].body).name).toBe('***')
  })

  it('не позволяет переименовать канал в совпадающее очищенное имя', async () => {
    const api = mockApi()
    api.state.channels.push({ id: '4', name: '****', removable: true })
    const { user } = await openChat()
    await user.click(screen.getByRole('button', { name: 'Управление каналом custom' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Переименовать' }))
    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByLabelText(/Имя канала/)
    await user.clear(input)
    await user.type(input, 'fuck{Enter}')
    expect(await screen.findByText('Канал с таким именем уже существует')).toBeTruthy()
    expect(api.mutations()).toHaveLength(0)
    await user.clear(input)
    await user.type(input, 'блядь{Enter}')
    expect(await screen.findByRole('button', { name: '# *****' })).toBeTruthy()
    expect(api.mutations()[0][1].method).toBe('PATCH')
    expect(JSON.parse(api.mutations()[0][1].body).name).toBe('*****')
  })
})
