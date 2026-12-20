import { beforeEach, describe, expect, it, vi } from 'vitest'

const sentry = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }))
vi.mock('@sentry/react', () => sentry)

let monitoring
let ApiError

beforeEach(async () => {
  vi.resetModules()
  sentry.init.mockReset()
  sentry.captureException.mockReset().mockReturnValue('test-event-id')
  monitoring = await import('../src/monitoring.js')
  ApiError = (await import('../src/api/ApiError.js')).default
})

const enable = () => monitoring.initializeMonitoring({ enabled: true, dsn: 'https://public@sentry.example.com/1' })

describe('Коллектор ошибок', () => {
  it('не включает SDK без DSN или вне production', async () => {
    expect(await monitoring.initializeMonitoring({ enabled: true, dsn: '' })).toBe(false)
    expect(await monitoring.initializeMonitoring({ enabled: false, dsn: 'https://public@sentry.example.com/1' })).toBe(false)
    expect(sentry.init).not.toHaveBeenCalled()
    expect(monitoring.reportUnexpectedError(new Error('test'))).toBeUndefined()
  })

  it('передаёт DSN, окружение и релиз из конфигурации и включается один раз', async () => {
    expect(await monitoring.initializeMonitoring({
      enabled: true, dsn: 'https://public@sentry.example.com/1', environment: 'production', release: 'test-release',
    })).toBe(true)
    await enable()
    expect(sentry.init).toHaveBeenCalledTimes(1)
    expect(sentry.init).toHaveBeenCalledWith(expect.objectContaining({
      dsn: 'https://public@sentry.example.com/1', environment: 'production', release: 'test-release',
      sendDefaultPii: false, maxBreadcrumbs: 0, enableLogs: false, tracesSampleRate: 0,
      beforeSend: monitoring.beforeSend,
    }))
  })

  it('сбой инициализации коллектора не останавливает запуск приложения', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    sentry.init.mockImplementation(() => { throw new Error('SDK unavailable') })
    expect(await enable()).toBe(false)
    expect(monitoring.reportUnexpectedError(new Error('test'))).toBeUndefined()
  })

  it.each([
    ['invalidCredentials', 401], ['usernameTaken', 409], ['channelNotFound', 404],
    ['network', undefined], ['messageUnconfirmed', undefined],
    ['channelUnconfirmed', undefined], ['signupUnconfirmed', undefined],
  ])('не отправляет ожидаемую ошибку %s', async (code, status) => {
    await enable()
    expect(monitoring.reportUnexpectedError(new ApiError(code, status))).toBeUndefined()
    expect(sentry.captureException).not.toHaveBeenCalled()
  })

  it('не отправляет отмену и обычный сбой fetch', async () => {
    await enable()
    monitoring.reportUnexpectedError(new DOMException('Aborted', 'AbortError'))
    monitoring.reportUnexpectedError(new TypeError('Failed to fetch'))
    expect(sentry.captureException).not.toHaveBeenCalled()
  })

  it('отправляет неожиданные ошибки и 5xx без данных запроса', async () => {
    await enable()
    const error = new ApiError('chatLoad', 500)
    expect(monitoring.reportUnexpectedError(error, { area: 'query' })).toBe('test-event-id')
    expect(sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { area: 'query', api_code: 'chatLoad', api_status: 500 },
    })
    const renderError = new TypeError('Unexpected render failure')
    monitoring.reportUnexpectedError(renderError, { area: 'react' })
    expect(sentry.captureException).toHaveBeenLastCalledWith(renderError, { tags: { area: 'react' } })
  })

  it('удаляет данные пользователя, формы, запросы и breadcrumbs перед отправкой', () => {
    const event = {
      event_id: 'event', exception: { values: [{ type: 'Error', value: 'Technical failure' }] },
      user: { username: 'private-user' }, extra: { token: 'jwt-secret', password: 'password-secret', body: 'private-message' },
      breadcrumbs: [{ message: 'private-message' }],
      request: { url: 'https://chat.example/login?token=jwt-secret#private', method: 'POST', headers: { Authorization: 'Bearer jwt-secret' }, data: { password: 'password-secret' }, cookies: 'cookie-secret' },
      contexts: { browser: { name: 'Firefox' }, state: { token: 'jwt-secret' } },
    }
    const cleaned = monitoring.beforeSend(event, {})
    expect(cleaned.request).toEqual({ url: 'https://chat.example/login', method: 'POST' })
    expect(cleaned.breadcrumbs).toEqual([])
    expect(cleaned.user).toBeUndefined()
    expect(cleaned.extra).toBeUndefined()
    expect(cleaned.contexts.state).toBeUndefined()
    for (const value of ['jwt-secret', 'password-secret', 'private-message', 'private-user', 'cookie-secret']) {
      expect(JSON.stringify(cleaned)).not.toContain(value)
    }
    expect(event.extra.token).toBe('jwt-secret')
    expect(cleaned.exception).toEqual(event.exception)
  })

  it('отфильтровывает ожидаемые ошибки даже при автоматическом захвате SDK', () => {
    expect(monitoring.beforeSend({ event_id: 'expected' }, { originalException: new ApiError('invalidCredentials', 401) })).toBeNull()
  })

  it('сообщает об ошибках Query и Mutation централизованно, не передавая ключ с токеном', async () => {
    await enable()
    const { default: createQueryClient } = await import('../src/queryClient.js')
    const client = createQueryClient()
    const error = new ApiError('chatLoad', 500)
    try {
      await expect(client.fetchQuery({
        queryKey: ['chat', 'private-jwt', 'channels'], queryFn: async () => { throw error }, retry: false,
      })).rejects.toBe(error)
      const mutation = client.getMutationCache().build(client, {
        mutationFn: async () => { throw error }, retry: false,
      })
      await expect(mutation.execute({ password: 'private-password' })).rejects.toBe(error)
      expect(sentry.captureException).toHaveBeenCalledTimes(2)
      expect(sentry.captureException.mock.calls.map(([, context]) => context.tags.area)).toEqual(['query', 'mutation'])
      expect(JSON.stringify(sentry.captureException.mock.calls)).not.toContain('private-jwt')
      expect(JSON.stringify(sentry.captureException.mock.calls)).not.toContain('private-password')
    } finally {
      client.clear()
    }
  })

  it('ошибка самого SDK не мешает обработке исходной ошибки', async () => {
    await enable()
    sentry.captureException.mockImplementation(() => { throw new Error('SDK failure') })
    expect(() => monitoring.reportUnexpectedError(new Error('App failure'))).not.toThrow()
  })
})
