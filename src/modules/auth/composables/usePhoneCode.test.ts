import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { authApi } from '@/api/auth/auth.api'
import { ApiError } from '@/services/http/error'
import { usePhoneCode } from './usePhoneCode'

vi.mock('@/api/auth/auth.api', () => ({ authApi: { sendPhoneCode: vi.fn() } }))

let scope: ReturnType<typeof effectScope>
const phone = ref('13800138000')
let sms: ReturnType<typeof usePhoneCode>

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-08T00:00:00Z'))
  phone.value = '13800138000'
  scope = effectScope()
  sms = scope.run(() => usePhoneCode(phone))!
  vi.mocked(authApi.sendPhoneCode).mockReset().mockResolvedValue(null)
})
afterEach(() => {
  scope.stop()
  vi.useRealTimers()
})

describe('短信验证码冷却和请求状态', () => {
  it('不合法手机号不发送', async () => {
    phone.value = '12345'
    expect(sms.canSend.value).toBe(false)
    expect(await sms.send()).toBe(false)
    expect(authApi.sendPhoneCode).not.toHaveBeenCalled()
  })

  it('成功后冷却 60 秒，到期可重新发送', async () => {
    await sms.send()
    expect(authApi.sendPhoneCode).toHaveBeenCalledWith({ phone: '13800138000' })
    expect(sms.remaining.value).toBe(60)
    expect(await sms.send()).toBe(false)
    vi.advanceTimersByTime(59_000)
    expect(sms.remaining.value).toBe(1)
    vi.advanceTimersByTime(1_000)
    expect(sms.canSend.value).toBe(true)
  })

  it('切换手机号各自计时，返回原号码仍处于冷却', async () => {
    await sms.send()
    phone.value = '13900139000'
    expect(sms.canSend.value).toBe(true)
    await sms.send()
    phone.value = '13800138000'
    expect(sms.remaining.value).toBe(60)
    expect(sms.canSend.value).toBe(false)
  })

  it('发送中不允许重复请求', async () => {
    let resolveRequest: (result: null) => void = () => {}
    vi.mocked(authApi.sendPhoneCode).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve
        }),
    )
    const first = sms.send()
    expect(sms.sending.value).toBe(true)
    expect(await sms.send()).toBe(false)
    expect(authApi.sendPhoneCode).toHaveBeenCalledOnce()
    resolveRequest(null)
    await first
    expect(sms.sending.value).toBe(false)
  })

  it.each([
    new ApiError('请求太频繁', 'RATE_LIMITED', 429),
    new ApiError('请求太频繁', 'AUTH-20000', 400),
  ])('服务端限流也保持冷却：$code', async (failure) => {
    vi.mocked(authApi.sendPhoneCode).mockRejectedValue(failure)
    await expect(sms.send()).rejects.toBe(failure)
    expect(sms.remaining.value).toBe(60)
    expect(sms.sending.value).toBe(false)
  })

  it('短信服务失败不显示成功且可重试', async () => {
    vi.mocked(authApi.sendPhoneCode).mockRejectedValue(
      new ApiError('短信发送失败', 'DEPENDENCY_UNAVAILABLE', 503),
    )
    await expect(sms.send()).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' })
    expect(sms.remaining.value).toBe(0)
    expect(sms.canSend.value).toBe(true)
  })

  it('页面销毁后不会由迟到的发送结果重新建立计时器', async () => {
    let resolveRequest: (result: null) => void = () => {}
    vi.mocked(authApi.sendPhoneCode).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve
        }),
    )
    const first = sms.send()
    scope.stop()
    resolveRequest(null)
    await first
    expect(vi.getTimerCount()).toBe(0)
  })
})
