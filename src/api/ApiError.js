export default class ApiError extends Error {
  constructor(code, status) {
    super(code)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}
