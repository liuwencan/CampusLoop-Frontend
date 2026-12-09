import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mount, type VueWrapper } from '@vue/test-utils'
import { authApi } from '@/api/auth/auth.api'
import { ApiError } from '@/services/http/error'
import { useAuthForm } from './useAuthForm'

vi.mock('@/api/auth/auth.api', () => ({
  authApi: { register: vi.fn(), login: vi.fn(), sendPhoneCode: vi.fn() },
}))

let wrapper: VueWrapper
let form: ReturnType<typeof useAuthForm>
let router: ReturnType<typeof createRouter>
const values = { phone: '13800138000', code: '012345' }

beforeEach(async () => {
  sessionStorage.clear()
  const component = { template: '<div />' }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component },
      { path: '/register', name: 'register', component },
      { path: '/account', name: 'account', component },
      { path: '/market', name: 'market', component },
    ],
  })
  await router.push('/register')
  const harness = defineComponent({
    setup() {
      form = useAuthForm()
      return () => null
    },
  })
  wrapper = mount(harness, { global: { plugins: [createPinia(), router] } })
})
afterEach(() => wrapper.unmount())

describe('认证页面交互编排', () => {
  it('切换登录/注册保留手机号及同号发送冷却', async () => {
    vi.mocked(authApi.sendPhoneCode).mockResolvedValue(null)
    form.phone.value = values.phone
    await form.sendCode()
    expect(form.remaining.value).toBe(60)
    await form.switchMode('login')
    expect(form.phone.value).toBe(values.phone)
    expect(form.loginMethod.value).toBe('PHONE_CODE')
    expect(form.remaining.value).toBeGreaterThan(0)
    await form.sendCode()
    expect(authApi.sendPhoneCode).toHaveBeenCalledOnce()
  })
  it('未同意条款不发请求', async () => {
    form.agreed.value = false
    await form.register(values)
    expect(authApi.register).not.toHaveBeenCalled()
    expect(form.feedback.value?.type).toBe('warning')
  })

  it('登录不依赖注册协议勾选状态', async () => {
    vi.mocked(authApi.login).mockResolvedValue({
      userId: 42,
      token: 'test-token',
      profile: {
        id: 42,
        username: 'student001',
        nickname: '同学',
        avatarUrl: null,
        role: 'USER',
        accountStatus: 'ACTIVE',
        campusIdentityStatus: null,
        realIdentityStatus: null,
      },
    })
    await router.push('/login')
    form.agreed.value = false
    await form.login({
      loginMode: 'USERNAME_PASSWORD',
      username: 'student001',
      password: 'Password123',
    })
    expect(authApi.login).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.name).toBe('market')
  })

  it('防止重复提交，注册后切回登录并回填账号', async () => {
    form.agreed.value = true
    let complete: (value: null) => void = () => {}
    vi.mocked(authApi.register).mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    const first = form.register(values)
    await form.register(values)
    expect(authApi.register).toHaveBeenCalledOnce()
    expect(form.loading.value).toBe(true)
    complete(null)
    await first
    expect(router.currentRoute.value.name).toBe('login')
    expect(form.phone.value).toBe(values.phone)
    expect(form.loginMethod.value).toBe('PHONE_CODE')
    expect(form.feedback.value?.message).toContain('重新获取')
    expect(form.feedback.value?.type).toBe('success')
    expect(form.loading.value).toBe(false)
    expect(authApi.login).not.toHaveBeenCalled()
  })

  it('重复账号留在注册页并恢复可提交状态', async () => {
    form.agreed.value = true
    vi.mocked(authApi.register).mockRejectedValue(
      new ApiError('账号已存在', 'USER_ALREADY_EXISTS', 409),
    )
    await form.register(values)
    expect(router.currentRoute.value.name).toBe('register')
    expect(form.feedback.value?.message).toContain('手机号已注册')
    expect(form.loading.value).toBe(false)
  })
})
