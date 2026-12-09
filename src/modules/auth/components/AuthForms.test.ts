import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import LoginForm from './LoginForm.vue'
import RegisterForm from './RegisterForm.vue'

let wrapper: VueWrapper
beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

describe('认证表单校验与模式隔离', () => {
  it('短信登录保留验证码前导零且只提交当前字段', async () => {
    wrapper = mount(LoginForm, {
      props: {
        phone: '13800138000',
        method: 'PHONE_CODE',
        loading: false,
        sending: false,
        remaining: 0,
        canSend: true,
      },
    })
    await wrapper.get('input[autocomplete="one-time-code"]').setValue('012345')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(wrapper.emitted('submit')).toEqual([
        [{ loginMode: 'PHONE_CODE', phone: '13800138000', code: '012345' }],
      ]),
    )
  })

  it('无效手机号和验证码不提交', async () => {
    wrapper = mount(LoginForm, {
      props: {
        phone: '123',
        method: 'PHONE_CODE',
        loading: false,
        sending: false,
        remaining: 0,
        canSend: false,
      },
    })
    await wrapper.get('input[autocomplete="one-time-code"]').setValue('abc123')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() => expect(wrapper.text()).toContain('验证码需为 6 位数字'))
    expect(wrapper.text()).toContain('中国大陆 11 位手机号')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('切换到手机密码登录后不提交短信字段且保留密码空格', async () => {
    wrapper = mount(LoginForm, {
      props: {
        phone: '13800138000',
        method: 'PHONE_CODE',
        loading: false,
        sending: false,
        remaining: 0,
        canSend: true,
      },
    })
    await wrapper.get('input[autocomplete="one-time-code"]').setValue('012345')
    await wrapper.setProps({ method: 'PHONE_PASSWORD' })
    await flushPromises()
    await wrapper.get('input[autocomplete="current-password"]').setValue(' password123 ')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(wrapper.emitted('submit')).toEqual([
        [{ loginMode: 'PHONE_PASSWORD', phone: '13800138000', password: ' password123 ' }],
      ]),
    )
    expect(wrapper.find('input[autocomplete="one-time-code"]').exists()).toBe(false)
  })

  it('用户名密码登录不提交手机号', async () => {
    wrapper = mount(LoginForm, {
      props: {
        phone: '13800138000',
        method: 'USERNAME_PASSWORD',
        loading: false,
        sending: false,
        remaining: 0,
        canSend: true,
      },
    })
    await wrapper.get('input[autocomplete="username"]').setValue('student001')
    await wrapper.get('input[autocomplete="current-password"]').setValue('Password123')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(wrapper.emitted('submit')).toEqual([
        [{ loginMode: 'USERNAME_PASSWORD', username: 'student001', password: 'Password123' }],
      ]),
    )
  })

  it('注册仅收集手机号和验证码，冷却按钮禁用且协议未勾选不能提交', async () => {
    wrapper = mount(RegisterForm, {
      props: {
        phone: '13800138000',
        disabled: true,
        loading: false,
        sending: false,
        remaining: 45,
        canSend: false,
      },
    })
    expect(wrapper.find('input[autocomplete="username"]').exists()).toBe(false)
    expect(wrapper.find('input[type="password"]').exists()).toBe(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[type="button"]').text()).toBe('45 秒后重发')
    expect(wrapper.get('button[type="button"]').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ disabled: false })
    await wrapper.get('input[autocomplete="one-time-code"]').setValue('012345')
    await wrapper.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(wrapper.emitted('submit')).toEqual([[{ phone: '13800138000', code: '012345' }]]),
    )
  })
})
