const prefix = '/api/v1'

const apiRoutes = {
  login: () => `${prefix}/login`,
  signup: () => `${prefix}/signup`,
  channels: () => `${prefix}/channels`,
  channel: (id) => `${apiRoutes.channels()}/${encodeURIComponent(id)}`,
  messages: () => `${prefix}/messages`,
}

export default apiRoutes
