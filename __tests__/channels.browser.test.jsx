import { afterEach, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { act, cleanup, render } from '@testing-library/react'
import init from '../src/init.jsx'

let queryClient

afterEach(() => {
  cleanup()
  queryClient?.clear()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

it('только создатель переключается в новый канал, тексты каналов однозначны', async () => {
  localStorage.clear()
  window.history.replaceState(null, '', '/login')
  const channels = [{ id: '1', name: 'general', removable: false }]
  const listeners = new Map()
  const socket = {
    connected: true,
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(handler)
    },
    off(event, handler) { listeners.get(event)?.delete(handler) },
    emit(event, payload) { listeners.get(event)?.forEach((handler) => handler(payload)) },
  }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options = {}) => {
    if (url === '/api/v1/login') return Response.json({ username: 'admin', token: 'test-token' })
    if (url.endsWith('/channels') && options.method === 'POST') {
      const channel = { id: '3', name: JSON.parse(options.body).name, removable: true }
      channels.push(channel)
      socket.emit('newChannel', channel)
      return Response.json(channel)
    }
    return Response.json(url.endsWith('/channels') ? channels : [])
  })
  const app = await init(socket)
  queryClient = app.props.children.props.children.props.client
  render(app)
  await userEvent.fill(page.getByLabelText('Ваш ник'), 'admin')
  await userEvent.fill(page.getByLabelText(/^Пароль$/), 'admin')
  await userEvent.click(page.getByRole('button', { name: 'Войти', exact: true }))
  await expect.element(page.getByRole('button', { name: '# general' })).toBeVisible()

  const remoteChannel = { id: '2', name: 'their-channel', removable: true }
  await act(async () => {
    channels.push(remoteChannel)
    socket.emit('newChannel', remoteChannel)
  })
  await expect.element(page.getByRole('button', { name: '# their-channel' })).toBeVisible()
  await expect.element(page.getByText('# general')).toBeVisible()
  await expect.element(page.getByRole('button', { name: '# general' })).toHaveAttribute('aria-pressed', 'true')
  await expect.element(page.getByRole('heading', { name: 'general', exact: true })).toBeVisible()

  await userEvent.click(page.getByRole('button', { name: '+', exact: true }))
  await userEvent.fill(page.getByLabelText(/^Имя канала$/), 'my-channel')
  await userEvent.click(page.getByRole('button', { name: 'Сохранить', exact: true }))
  await expect.element(page.getByText('# my-channel')).toBeVisible()
  await expect.element(page.getByRole('button', { name: '# my-channel' })).toHaveAttribute('aria-pressed', 'true')
  await expect.element(page.getByRole('heading', { name: 'my-channel', exact: true })).toBeVisible()
  await expect.element(page.getByRole('button', { name: '# general' })).toHaveAttribute('aria-pressed', 'false')
})
