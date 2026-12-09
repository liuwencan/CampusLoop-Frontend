import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { authApi } from '@/api/auth/auth.api'
import { userApi } from '@/api/user/user.api'
import type { UserProfileDto } from '@/api/user/user.dto'
import { ApiError } from '@/services/http/error'
import { tokenStorage } from '@/services/session/token-storage'
import { useAuthStore } from './auth.store'

vi.mock('@/api/auth/auth.api', () => ({ authApi: { login: vi.fn(), logout: vi.fn() } }))
vi.mock('@/api/user/user.api', () => ({ userApi: { me: vi.fn() } }))

const profile: UserProfileDto = {
  id: 42,
  username: 'student001',
  nickname: '测试同学',
  avatarUrl: null,
  role: 'USER',
  accountStatus: 'ACTIVE',
  campusIdentityStatus: null,
  realIdentityStatus: 'PENDING',
}

beforeEach(() => {
  sessionStorage.clear()
  setActivePinia(createPinia())
})

describe('认证会话生命周期', () => {
  it('手机号新用户的空用户名可以映射并建立会话', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      userId: 42,
      token: 'token-a',
      profile: { ...profile, username: null },
    })
    const store = useAuthStore()
    await store.login({ loginMode: 'PHONE_CODE', phone: '13800138000', code: '012345' })
    expect(store.isAuthenticated).toBe(true)
    expect(store.user?.username).toBeNull()
    expect(store.user?.displayName).toBe('测试同学')
  })
  it('登录映射领域模型且只持久化令牌', async () => {
    vi.mocked(authApi.login).mockResolvedValue({ userId: 42, token: 'token-a', profile })
    const store = useAuthStore()
    await store.login({
      loginMode: 'USERNAME_PASSWORD',
      username: 'student001',
      password: 'Password123',
    })
    expect(store.isAuthenticated).toBe(true)
    expect(store.user?.displayName).toBe('测试同学')
    expect(store.user?.campusVerification).toBeNull()
    expect(tokenStorage.read()).toBe('token-a')
    expect(sessionStorage.length).toBe(1)
  })

  it('刷新时向后端验证一次，多个恢复请求共享同一结果', async () => {
    tokenStorage.write('token-a')
    vi.mocked(userApi.me).mockResolvedValue(profile)
    const store = useAuthStore()
    await Promise.all([store.restoreSession(), store.restoreSession()])
    expect(userApi.me).toHaveBeenCalledOnce()
    expect(store.isAuthenticated).toBe(true)
  })

  it('过期会话被删除', async () => {
    tokenStorage.write('expired')
    vi.mocked(userApi.me).mockRejectedValue(new ApiError('请先登录', 'AUTH_NOT_LOGIN', 401))
    const store = useAuthStore()
    await store.restoreSession()
    expect(store.token).toBeNull()
    expect(tokenStorage.read()).toBeNull()
  })

  it('网络恢复失败保留令牌以便重试', async () => {
    tokenStorage.write('token-a')
    vi.mocked(userApi.me).mockRejectedValue(new ApiError('网络错误', 'NETWORK_ERROR'))
    const store = useAuthStore()
    await expect(store.restoreSession()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    expect(store.token).toBe('token-a')
  })

  it('退出失败时允许重试，成功后清空内存和存储', async () => {
    tokenStorage.write('token-a')
    const store = useAuthStore()
    vi.mocked(authApi.logout)
      .mockRejectedValueOnce(new ApiError('网络错误', 'NETWORK_ERROR'))
      .mockResolvedValueOnce(null)
    await expect(store.logout()).rejects.toBeInstanceOf(ApiError)
    expect(store.token).toBe('token-a')
    await store.logout()
    expect(store.token).toBeNull()
    expect(tokenStorage.read()).toBeNull()
  })
})
