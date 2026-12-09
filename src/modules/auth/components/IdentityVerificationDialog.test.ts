import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { Modal } from 'ant-design-vue'
import { identityApi } from '@/api/identity/identity.api'
import { ApiError } from '@/services/http/error'
import IdentityVerificationDialog from './IdentityVerificationDialog.vue'

vi.mock('@/api/identity/identity.api', () => ({
  identityApi: {
    campusStatus: vi.fn(),
    realStatus: vi.fn(),
    submitCampusManual: vi.fn(),
    submitReal: vi.fn(),
  },
}))

let wrapper: VueWrapper

beforeEach(() => {
  vi.resetAllMocks()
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
  vi.mocked(identityApi.campusStatus).mockResolvedValue({
    status: 'PENDING',
    method: null,
    maskedEmail: null,
    reviewReason: null,
  })
  vi.mocked(identityApi.realStatus).mockResolvedValue({
    status: 'PENDING',
    maskedIdNumber: null,
    reviewReason: null,
  })
})

afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

async function open(kind: 'campus' | 'real'): Promise<void> {
  wrapper = mount(IdentityVerificationDialog, {
    props: { kind },
    global: {
      stubs: {
        AModal: {
          props: { centered: Boolean },
          template: '<section><slot /><footer><slot name="footer" /></footer></section>',
        },
      },
    },
  })
  await flushPromises()
}

async function submit(): Promise<void> {
  const button = wrapper.findAll('button').find((item) => item.text() === '提交认证')
  expect(button).toBeDefined()
  await button!.trigger('click')
  await flushPromises()
}

describe('个人资料认证弹窗', () => {
  it('校园认证使用居中弹窗，空说明不提交，提交成功更新状态', async () => {
    vi.mocked(identityApi.submitCampusManual).mockResolvedValue({
      status: 'PENDING',
      method: 'MANUAL',
      maskedEmail: null,
      reviewReason: null,
    })
    await open('campus')
    expect(wrapper.findComponent(Modal).props('centered')).toBe(true)
    expect(wrapper.find('input').exists()).toBe(false)
    await submit()
    expect(identityApi.submitCampusManual).not.toHaveBeenCalled()
    await wrapper.get('textarea').setValue('某大学计算机学院在读学生，学号 20260001')
    await submit()
    expect(identityApi.submitCampusManual).toHaveBeenCalledWith({
      evidenceDescription: '某大学计算机学院在读学生，学号 20260001',
      materialUrl: null,
    })
    expect(wrapper.text()).toContain('认证申请已提交')
    expect(wrapper.emitted('status')?.at(-1)).toEqual(['campus', 'PENDING'])
  })

  it('实名弹窗校验身份证，成功后清除输入并仅展示脱敏信息', async () => {
    vi.mocked(identityApi.submitReal).mockResolvedValue({
      status: 'PENDING',
      maskedIdNumber: '**************123X',
      reviewReason: null,
    })
    await open('real')
    expect(wrapper.find('textarea').exists()).toBe(false)
    await wrapper.get('input[placeholder="请输入真实姓名"]').setValue(' 张同学 ')
    await wrapper.get('input[placeholder="请输入 18 位身份证号码"]').setValue('123')
    await submit()
    expect(identityApi.submitReal).not.toHaveBeenCalled()
    await wrapper.get('input[placeholder="请输入 18 位身份证号码"]').setValue('11010120000101123x')
    await submit()
    expect(identityApi.submitReal).toHaveBeenCalledWith({
      realName: '张同学',
      idNumber: '11010120000101123X',
    })
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.emitted('status')?.at(-1)).toEqual(['real', 'PENDING'])
  })

  it('后端提交失败保留输入和错误提示供用户重试', async () => {
    vi.mocked(identityApi.submitCampusManual).mockRejectedValue(
      new ApiError('提交失败，请稍后重试', 'NETWORK_ERROR'),
    )
    await open('campus')
    await wrapper.get('textarea').setValue('某大学在读学生')
    await submit()
    expect(wrapper.text()).toContain('提交失败，请稍后重试')
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('某大学在读学生')
    expect(
      wrapper
        .findAll('button')
        .find((item) => item.text() === '提交认证')
        ?.attributes('disabled'),
    ).toBeUndefined()
  })

  it('查询失败时禁止提交，重试成功后可以填写', async () => {
    vi.mocked(identityApi.realStatus).mockRejectedValueOnce(
      new ApiError('认证状态加载失败', 'NETWORK_ERROR'),
    )
    await open('real')
    expect(wrapper.text()).toContain('认证状态加载失败')
    expect(
      wrapper
        .findAll('button')
        .find((item) => item.text() === '提交认证')
        ?.attributes('disabled'),
    ).toBeDefined()
    await wrapper
      .findAll('button')
      .find((item) => item.text().replace(/\s/g, '') === '重试')!
      .trigger('click')
    await flushPromises()
    expect(
      wrapper
        .findAll('button')
        .find((item) => item.text() === '提交认证')
        ?.attributes('disabled'),
    ).toBeUndefined()
  })

  it('已认证时显示完成状态和关闭按钮', async () => {
    vi.mocked(identityApi.realStatus).mockResolvedValue({
      status: 'VERIFIED',
      maskedIdNumber: '**************123X',
      reviewReason: null,
    })
    await open('real')
    expect(wrapper.text()).toContain('你已完成此项认证')
    expect(wrapper.find('input').exists()).toBe(false)
    await wrapper
      .findAll('button')
      .find((item) => item.text().replace(/\s/g, '') === '关闭')!
      .trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('提交中阻止重复请求，关闭再打开不会保留实名输入', async () => {
    let finish: (() => void) | undefined
    vi.mocked(identityApi.submitReal).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = () =>
            resolve({ status: 'PENDING', maskedIdNumber: '**************123X', reviewReason: null })
        }),
    )
    await open('real')
    await wrapper.get('input[placeholder="请输入真实姓名"]').setValue('张同学')
    await wrapper.get('input[placeholder="请输入 18 位身份证号码"]').setValue('11010120000101123X')
    const submitButton = wrapper.findAll('button').find((item) => item.text() === '提交认证')!
    await Promise.all([submitButton.trigger('click'), submitButton.trigger('click')])
    await flushPromises()
    await submit()
    expect(identityApi.submitReal).toHaveBeenCalledOnce()
    expect(
      wrapper
        .findAll('button')
        .find((item) => item.text().replace(/\s/g, '') === '取消')
        ?.attributes('disabled'),
    ).toBeDefined()
    finish!()
    await flushPromises()
    wrapper.unmount()
    await open('real')
    expect(
      (wrapper.get('input[placeholder="请输入 18 位身份证号码"]').element as HTMLInputElement)
        .value,
    ).toBe('')
    expect(
      (wrapper.get('input[placeholder="请输入真实姓名"]').element as HTMLInputElement).value,
    ).toBe('')
  })
})
