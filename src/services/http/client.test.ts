import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { configureHttpAuth, httpClient, request } from './client'
import { authApi } from '@/api/auth/auth.api'
import { userApi } from '@/api/user/user.api'

const mock = new MockAdapter(httpClient)
const onUnauthorized = vi.fn()
let token: string | null

beforeEach(() => {
  token = 'session-a'
  configureHttpAuth({ getToken: () => token, onUnauthorized })
})
afterEach(() => mock.reset())

describe('后端认证接口与统一 HTTP 客户端', () => {
  it('发送手机验证码仅传手机号且不附加令牌', async () => {
    mock.onPost('/business/auth/phone-code').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({ phone: '13800138000' })
      expect(config.headers?.Authorization).toBeUndefined()
      return [200, { success: true, data: null }]
    })
    await expect(authApi.sendPhoneCode({ phone: '13800138000' })).resolves.toBeNull()
  })

  it.each([
    { loginMode: 'PHONE_CODE' as const, phone: '13800138000', code: '012345' },
    { loginMode: 'PHONE_PASSWORD' as const, phone: '13800138000', password: ' password123 ' },
    { loginMode: 'USERNAME_PASSWORD' as const, username: 'student001', password: ' password123 ' },
  ])('三种登录请求按契约发送：$loginMode', async (values) => {
    mock.onPost('/business/auth/login').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual(values)
      expect(config.headers?.Authorization).toBeUndefined()
      return [
        200,
        { success: true, data: { userId: 42, token: 'test-token', profile: { username: null } } },
      ]
    })
    await expect(authApi.login(values)).resolves.toMatchObject({ token: 'test-token' })
  })

  it('注册发送精确 JSON，不附加旧 token，并支持 data:null', async () => {
    const values = { phone: '13800138000', code: '012345' }
    mock.onPost('/business/auth/register').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual(values)
      expect(config.headers?.Authorization).toBeUndefined()
      return [200, { success: true, data: null }]
    })
    await expect(authApi.register(values)).resolves.toBeNull()
  })

  it('登录错误保留后端业务码，并且不会清除已有会话', async () => {
    mock.onPost('/business/auth/login').reply(401, {
      success: false,
      message: '账号或密码错误',
      errorCode: 'AUTH_INVALID_CREDENTIALS',
      data: null,
    })
    await expect(
      authApi.login({
        loginMode: 'USERNAME_PASSWORD',
        username: 'student001',
        password: 'wrong-password',
      }),
    ).rejects.toMatchObject({ code: 'AUTH_INVALID_CREDENTIALS', status: 401 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('当前用户请求携带 Bearer token 并解包数据', async () => {
    mock.onGet('/business/users/me').reply((config) => {
      expect(config.headers?.Authorization).toBe('Bearer session-a')
      return [200, { success: true, data: { id: 42 } }]
    })
    await expect(userApi.me()).resolves.toEqual({ id: 42 })
  })

  it('注销使用 POST 并携带当前令牌', async () => {
    mock.onPost('/business/auth/logout').reply((config) => {
      expect(config.headers?.Authorization).toBe('Bearer session-a')
      return [200, { success: true, data: null }]
    })
    await expect(authApi.logout()).resolves.toBeNull()
  })

  it('受保护请求的 401 触发统一会话清理', async () => {
    mock
      .onGet('/business/users/me')
      .reply(401, { errorCode: 'AUTH_NOT_LOGIN', message: '请先登录' })
    await expect(userApi.me()).rejects.toMatchObject({ code: 'AUTH_NOT_LOGIN' })
    expect(onUnauthorized).toHaveBeenCalledOnce()
  })

  it('旧令牌请求迟到的 401 不清理新会话', async () => {
    mock.onGet('/business/users/me').reply(() => {
      token = 'session-b'
      return [401, { errorCode: 'AUTH_NOT_LOGIN', message: '请先登录' }]
    })
    await expect(userApi.me()).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('HTTP 200 的业务失败仍会 reject', async () => {
    mock.onPost('/business/auth/register').reply(200, {
      success: false,
      errorCode: 'USER_ALREADY_EXISTS',
      message: '账号已存在',
      data: null,
    })
    await expect(authApi.register({ phone: '13800138000', code: '012345' })).rejects.toMatchObject({
      code: 'USER_ALREADY_EXISTS',
    })
  })

  it('将限流和网络异常转换为可展示的错误', async () => {
    mock.onGet('/rate-limit').reply(429)
    await expect(request({ url: '/rate-limit' })).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    mock.onGet('/offline').networkError()
    await expect(request({ url: '/offline' })).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('拒绝不符合统一协议的响应', async () => {
    mock.onGet('/invalid').reply(200, '<html>proxy error</html>')
    await expect(request({ url: '/invalid' })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
})
