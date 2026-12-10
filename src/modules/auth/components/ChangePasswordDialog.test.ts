import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { Modal } from 'ant-design-vue'
import { userApi } from '@/api/user/user.api'
import { authApi } from '@/api/auth/auth.api'
import { ApiError } from '@/services/http/error'
import { tokenStorage } from '@/services/session/token-storage'
import { useAuthStore } from '../stores/auth.store'
import ChangePasswordDialog from './ChangePasswordDialog.vue'

vi.mock('@/api/user/user.api', () => ({ userApi: { changePassword: vi.fn() } }))
vi.mock('@/api/auth/auth.api', () => ({ authApi: { sendPhoneCode: vi.fn() } }))

let wrapper: VueWrapper
let auth: ReturnType<typeof useAuthStore>

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()
  tokenStorage.write('password-session')
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  const pinia = createPinia()
  auth = useAuthStore(pinia)
  wrapper = mount(ChangePasswordDialog, {
    props: { open: true },
    global: {
      plugins: [pinia],
      stubs: {
        AModal: {
          props: { open: Boolean, centered: Boolean, closable: Boolean },
          template: '<section><slot /><footer><slot name="footer" /></footer></section>',
        },
      },
    },
  })
})

afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
})

function button(label: string) {
  return wrapper.findAll('button').find((item) => item.text().replace(/\s/g, '') === label)!
}

async function fill(): Promise<void> {
  await wrapper.get('input[autocomplete="new-password"]').setValue(' NewPassword456 ')
  await wrapper.get('input[type="tel"]').setValue('13800138000')
  await wrapper.get('input[autocomplete="one-time-code"]').setValue('012345')
}

async function submit(): Promise<void> {
  await button('修改密码').trigger('click')
  await flushPromises()
}

describe('修改密码弹窗', () => {
  it('居中打开，未填手机号时不能发验证码，发送成功后进入同号倒计时', async () => {
    expect(wrapper.findComponent(Modal).props('centered')).toBe(true)
    expect(button('获取验证码').attributes('disabled')).toBeDefined()
    vi.mocked(authApi.sendPhoneCode).mockResolvedValue(null)
    await fill()
    await button('获取验证码').trigger('click')
    await flushPromises()
    expect(authApi.sendPhoneCode).toHaveBeenCalledWith({ phone: '13800138000' })
    expect(wrapper.text()).toContain('验证码已发送')
    expect(button('60秒后重发').attributes('disabled')).toBeDefined()
    expect(
      (wrapper.get('input[autocomplete="one-time-code"]').element as HTMLInputElement).value,
    ).toBe('')
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await wrapper.get('input[type="tel"]').setValue('13800138000')
    expect(wrapper.text()).toContain('60 秒后重发')
  })

  it.each([
    ['input[type="tel"]', '123'],
    ['input[autocomplete="one-time-code"]', '12345'],
    ['input[autocomplete="new-password"]', 'short'],
    ['input[autocomplete="new-password"]', '        '],
  ])('无效字段 %s 不发送改密请求', async (selector, value) => {
    await fill()
    await wrapper.get(selector).setValue(value)
    await submit()
    expect(userApi.changePassword).not.toHaveBeenCalled()
    expect(auth.token).toBe('password-session')
  })

  it('成功提交保留验证码前导零和密码空格，清除会话并通知页面跳转', async () => {
    vi.mocked(userApi.changePassword).mockResolvedValue(null)
    await fill()
    await submit()
    expect(userApi.changePassword).toHaveBeenCalledWith({
      phone: '13800138000',
      code: '012345',
      newPassword: ' NewPassword456 ',
    })
    expect(auth.token).toBeNull()
    expect(tokenStorage.read()).toBeNull()
    expect(wrapper.emitted('changed')).toHaveLength(1)
    expect(
      (wrapper.get('input[autocomplete="new-password"]').element as HTMLInputElement).value,
    ).toBe('')
  })

  it.each([
    ['PHONE_CODE_INVALID', '验证码错误或已过期', 400],
    ['AUTH_FORBIDDEN', '手机号与当前账号不一致', 403],
    ['RESOURCE_CONFLICT', '账号资料已变化', 409],
  ] as const)('后端错误 %s 保留会话并提示重试', async (code, message, status) => {
    vi.mocked(userApi.changePassword).mockRejectedValue(new ApiError(message, code, status))
    await fill()
    await submit()
    expect(wrapper.text()).toContain(message)
    if (code !== 'PHONE_CODE_INVALID') expect(wrapper.text()).toContain('请重新获取验证码')
    expect(auth.token).toBe('password-session')
    expect(wrapper.emitted('changed')).toBeUndefined()
    expect(
      (wrapper.get('input[autocomplete="one-time-code"]').element as HTMLInputElement).value,
    ).toBe('')
  })

  it('验证码发送失败显示错误并允许重新发送', async () => {
    vi.mocked(authApi.sendPhoneCode).mockRejectedValue(
      new ApiError('短信发送失败', 'DEPENDENCY_UNAVAILABLE', 503),
    )
    await fill()
    await button('获取验证码').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('短信发送失败')
    expect(button('获取验证码').attributes('disabled')).toBeUndefined()
  })

  it('重复点击只发送一个改密请求，提交期间不能关闭', async () => {
    let finish: (() => void) | undefined
    vi.mocked(userApi.changePassword).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(null)
        }),
    )
    await fill()
    await Promise.all([button('修改密码').trigger('click'), button('修改密码').trigger('click')])
    await flushPromises()
    expect(userApi.changePassword).toHaveBeenCalledOnce()
    expect(button('取消').attributes('disabled')).toBeDefined()
    expect(wrapper.findComponent(Modal).props('closable')).toBe(false)
    finish!()
    await flushPromises()
  })

  it('取消后重新打开清空密码和验证码', async () => {
    await fill()
    await button('取消').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    expect(
      (wrapper.get('input[autocomplete="new-password"]').element as HTMLInputElement).value,
    ).toBe('')
    expect(
      (wrapper.get('input[autocomplete="one-time-code"]').element as HTMLInputElement).value,
    ).toBe('')
  })
})
