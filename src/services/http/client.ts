import axios from 'axios'
import type { AxiosRequestConfig } from 'axios'
import type { ApiResponse } from '@/shared/types/response'
import { ApiError, normalizeError } from './error'

interface HttpAuthBridge {
  getToken: () => string | null
  onUnauthorized: () => void
}

let authBridge: HttpAuthBridge | undefined

export function getHttpToken(): string | null {
  return authBridge?.getToken() ?? null
}

/** 流式请求与 Axios 共用认证桥；旧请求不可清除新登录态。 */
export function handleStreamUnauthorized(sentToken: string | null): void {
  if (sentToken && sentToken === authBridge?.getToken()) authBridge?.onUnauthorized()
}

/** 在应用装配时注入认证能力，HTTP 层不反向导入 Pinia 或 Router。 */
export function configureHttpAuth(bridge: HttpAuthBridge): void {
  authBridge = bridge
}

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
})

export interface PageResult<T> extends ApiResponse<T[]> {
  pageNo: number
  totalCount: number
  pageSize: number
  totalPage: number
}

// 公开认证接口不附带旧令牌，错误密码也不应被误判为现有会话过期。
const publicEndpoints = new Set([
  '/business/auth/login',
  '/business/auth/register',
  '/business/auth/phone-code',
])

httpClient.interceptors.request.use((config) => {
  const token = authBridge?.getToken()
  if (token && !publicEndpoints.has(config.url ?? '')) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

httpClient.interceptors.response.use(undefined, (error: unknown) => {
  const normalized = normalizeError(error)
  if (axios.isAxiosError(error)) {
    const sentToken: unknown = error.config?.headers?.Authorization
    // 忽略旧请求的迟到 401，防止它清掉刚刚重新登录的新会话。
    if (
      (normalized.status === 401 || normalized.code === 'AUTH_NOT_LOGIN') &&
      sentToken &&
      sentToken === `Bearer ${authBridge?.getToken()}`
    ) {
      authBridge?.onUnauthorized()
    }
  }
  return Promise.reject(normalized)
})

/** 统一解包响应；HTTP 200 且 success=false 也按失败处理。 */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await httpClient.request<ApiResponse<T>>(config)
  const body = response.data
  if (!body || typeof body.success !== 'boolean') {
    throw new ApiError('服务返回了无法识别的数据，请稍后重试。', 'INVALID_RESPONSE')
  }
  if (!body.success) {
    if (
      body.errorCode === 'AUTH_NOT_LOGIN' &&
      authBridge?.getToken() &&
      response.config.headers.Authorization === `Bearer ${authBridge.getToken()}`
    ) {
      authBridge?.onUnauthorized()
    }
    throw new ApiError(
      body.message || '操作失败，请稍后再试。',
      body.errorCode || 'BUSINESS_ERROR',
      response.status,
    )
  }
  return body.data
}

export async function requestPage<T>(config: AxiosRequestConfig): Promise<PageResult<T>> {
  const response = await httpClient.request<PageResult<T>>(config)
  const body = response.data
  if (!body || typeof body.success !== 'boolean' || !Array.isArray(body.data)) {
    throw new ApiError('服务返回了无法识别的分页数据，请稍后重试。', 'INVALID_RESPONSE')
  }
  if (!body.success) {
    throw new ApiError(
      body.message || '操作失败，请稍后再试。',
      body.errorCode || 'BUSINESS_ERROR',
      response.status,
    )
  }
  return body
}
