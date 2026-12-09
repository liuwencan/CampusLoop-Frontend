import axios from 'axios'

/** 让业务层只处理统一错误，不耦合 Axios 异常结构。 */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isAxiosError(error)) {
    const body: unknown = error.response?.data
    const data = typeof body === 'object' && body !== null ? body : {}
    const code =
      'errorCode' in data && typeof data.errorCode === 'string' ? data.errorCode : 'HTTP_ERROR'
    const message = 'message' in data && typeof data.message === 'string' ? data.message : null
    const status = error.response?.status
    if (message) return new ApiError(message, code, status)
    if (status === 429) return new ApiError('操作过于频繁，请稍后再试。', 'RATE_LIMITED', status)
    if (!error.response) {
      return new ApiError(
        error.code === 'ECONNABORTED'
          ? '请求超时，请稍后重试。'
          : '网络连接失败，请检查网络或稍后重试。',
        'NETWORK_ERROR',
      )
    }
    return new ApiError('服务暂时不可用，请稍后再试。', code, status)
  }
  return new ApiError('操作失败，请稍后再试。', 'UNKNOWN_ERROR')
}
