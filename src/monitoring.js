import ApiError from './api/ApiError.js'

let sdk

export function isExpectedError(error) {
  if (error?.name === 'AbortError') return true
  if (error instanceof ApiError) {
    if (error.status >= 400 && error.status < 500) return true
    return ['network', 'messageUnconfirmed', 'channelUnconfirmed', 'signupUnconfirmed'].includes(error.code)
  }
  return error instanceof TypeError && /^(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.)$/.test(error.message)
}

function safeUrl(value) {
  if (!value) return undefined
  return value.split(/[?#]/)[0]
}

export function beforeSend(event, hint) {
  if (isExpectedError(hint?.originalException)) return null
  const { user: _user, extra: _extra, breadcrumbs: _breadcrumbs, request, contexts, ...safeEvent } = event
  return {
    ...safeEvent,
    breadcrumbs: [],
    ...(request && { request: { url: safeUrl(request.url), method: request.method } }),
    ...(contexts && { contexts: { browser: contexts.browser, os: contexts.os, device: contexts.device } }),
  }
}

export async function initializeMonitoring({
  dsn = import.meta.env.VITE_SENTRY_DSN,
  environment = import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
  release = import.meta.env.VITE_SENTRY_RELEASE || undefined,
  enabled = import.meta.env.PROD,
} = {}) {
  if (!enabled || !dsn) return false
  if (sdk) return true
  try {
    const sentry = await import('@sentry/react')
    sentry.init({
      dsn,
      environment,
      release,
      sendDefaultPii: false,
      maxBreadcrumbs: 0,
      enableLogs: false,
      tracesSampleRate: 0,
      beforeSend,
    })
    sdk = sentry
    return true
  } catch (error) {
    console.error(error)
    return false
  }
}

export function reportUnexpectedError(error, { area = 'application' } = {}) {
  if (!sdk || isExpectedError(error)) return undefined
  try {
    return sdk.captureException(error, {
      tags: {
        area,
        ...(error instanceof ApiError && { api_code: error.code, api_status: error.status }),
      },
    })
  } catch {
    return undefined
  }
}
