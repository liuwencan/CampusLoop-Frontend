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
    submitCampus: vi.fn(),
    submitReal: vi.fn(),
  },
}))

let wrapper: VueWrapper
const campusApplication = {
  studentNumber: '0020260001',
  realName: '张同学',
  schoolName: '测试大学',
  campusName: '主校区',
}

async function fillCampus(): Promise<void> {
  await wrapper
    .get('input[placeholder="请输入学号"]')
    .setValue(` ${campusApplication.studentNumber} `)
  await wrapper.get('input[placeholder="请输入姓名"]').setValue(` ${campusApplication.realName} `)
  await wrapper
    .get('input[placeholder="请输入学校名称"]')
    .setValue(` ${campusApplication.schoolName} `)
  await wrapper
    .get('input[placeholder="请输入校区名称"]')
    .setValue(` ${campusApplication.campusName} `)
}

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
    studentNumber: null,
    realName: null,
    schoolName: null,
    campusName: null,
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
  it('校园认证使用居中弹窗，四项必填并保留学号前导零', async () => {
    vi.mocked(identityApi.submitCampus).mockResolvedValue({
      status: 'PENDING',
      ...campusApplication,
      reviewReason: null,
    })
    await open('campus')
    expect(wrapper.findComponent(Modal).props('centered')).toBe(true)
    expect(wrapper.findAll('input')).toHaveLength(4)
    expect(wrapper.text()).toContain('未提交')
    expect(wrapper.emitted('status')?.at(-1)).toEqual(['campus', 'PENDING', false])
    expect(identityApi.realStatus).not.toHaveBeenCalled()
    await submit()
    expect(identityApi.submitCampus).not.toHaveBeenCalled()
    await fillCampus()
    await submit()
    expect(identityApi.submitCampus).toHaveBeenCalledWith(campusApplication)
    expect(wrapper.text()).toContain('认证申请已提交')
    expect(wrapper.emitted('status')?.at(-1)).toEqual(['campus', 'PENDING', true])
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

  it.each(['PENDING', 'REJECTED'] as const)(
    '已有校园申请 %s 时回填四项资料并允许修改重提',
    async (status) => {
      vi.mocked(identityApi.campusStatus).mockResolvedValue({
        status,
        ...campusApplication,
        reviewReason: status === 'REJECTED' ? '请核对校区' : null,
      })
      vi.mocked(identityApi.submitCampus).mockResolvedValue({
        status: 'PENDING',
        ...campusApplication,
        campusName: '新校区',
        reviewReason: null,
      })
      await open('campus')
      expect(
        (wrapper.get('input[placeholder="请输入学号"]').element as HTMLInputElement).value,
      ).toBe(campusApplication.studentNumber)
      expect(
        (wrapper.get('input[placeholder="请输入姓名"]').element as HTMLInputElement).value,
      ).toBe(campusApplication.realName)
      expect(
        (wrapper.get('input[placeholder="请输入学校名称"]').element as HTMLInputElement).value,
      ).toBe(campusApplication.schoolName)
      expect(
        (wrapper.get('input[placeholder="请输入校区名称"]').element as HTMLInputElement).value,
      ).toBe(campusApplication.campusName)
      expect(wrapper.text()).not.toContain('未提交')
      expect(wrapper.text()).not.toContain('请核对校区')
      expect(wrapper.find('.dialog-hint').exists()).toBe(false)
      await wrapper.get('input[placeholder="请输入校区名称"]').setValue('新校区')
      await submit()
      expect(identityApi.submitCampus).toHaveBeenCalledWith({
        ...campusApplication,
        campusName: '新校区',
      })
      expect(wrapper.text()).not.toContain('请核对校区')
    },
  )

  it.each([
    ['请输入学号', 512],
    ['请输入姓名', 100],
    ['请输入学校名称', 128],
    ['请输入校区名称', 128],
  ] as const)('%s 校验空白与长度上限', async (placeholder, max) => {
    await open('campus')
    await fillCampus()
    const input = wrapper.get(`input[placeholder="${placeholder}"]`)
    await input.setValue('   ')
    await submit()
    expect(identityApi.submitCampus).not.toHaveBeenCalled()
    await input.setValue('字'.repeat(max + 1))
    await submit()
    expect(identityApi.submitCampus).not.toHaveBeenCalled()
  })

  it('校园资料提交冲突后重新查询并回填最新资料供重试', async () => {
    vi.mocked(identityApi.campusStatus)
      .mockResolvedValueOnce({ status: 'PENDING', ...campusApplication, reviewReason: null })
      .mockResolvedValueOnce({
        status: 'REJECTED',
        ...campusApplication,
        campusName: '最新校区',
        reviewReason: '请核对资料',
      })
    vi.mocked(identityApi.submitCampus).mockRejectedValue(
      new ApiError('资料变更', 'RESOURCE_CONFLICT', 409),
    )
    await open('campus')
    await submit()
    expect(identityApi.campusStatus).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('已重新读取最新状态')
    expect(
      (wrapper.get('input[placeholder="请输入校区名称"]').element as HTMLInputElement).value,
    ).toBe('最新校区')
    expect(wrapper.emitted('status')?.at(-1)).toEqual(['campus', 'REJECTED', true])
  })

  it('旧申请缺少四项资料时不展示审核说明并允许重新填写', async () => {
    vi.mocked(identityApi.campusStatus).mockResolvedValue({
      status: 'REJECTED',
      studentNumber: null,
      realName: null,
      schoolName: null,
      campusName: null,
      reviewReason: '请重新提交四项认证资料',
    })
    vi.mocked(identityApi.submitCampus).mockResolvedValue({
      status: 'PENDING',
      ...campusApplication,
      reviewReason: null,
    })
    await open('campus')
    expect(wrapper.text()).not.toContain('请重新提交四项认证资料')
    await fillCampus()
    await submit()
    expect(identityApi.submitCampus).toHaveBeenCalledWith(campusApplication)
    expect(wrapper.text()).toContain('认证申请已提交')
  })

  it('校园申请已被审核通过时刷新状态并禁止重提', async () => {
    vi.mocked(identityApi.campusStatus)
      .mockResolvedValueOnce({ status: 'PENDING', ...campusApplication, reviewReason: null })
      .mockResolvedValueOnce({ status: 'VERIFIED', ...campusApplication, reviewReason: null })
    vi.mocked(identityApi.submitCampus).mockRejectedValue(
      new ApiError('校园身份已通过', 'IDENTITY_ALREADY_VERIFIED', 409),
    )
    await open('campus')
    await submit()
    expect(wrapper.text()).toContain('已认证')
    expect(wrapper.find('.ant-alert-success').exists()).toBe(false)
    expect(wrapper.findAll('button').some((item) => item.text() === '提交认证')).toBe(false)
    expect(wrapper.get('input[placeholder="请输入学号"]').attributes('disabled')).toBeDefined()
    expect(wrapper.emitted('status')?.at(-1)).toEqual(['campus', 'VERIFIED', true])
  })

  it('后端提交失败保留输入和错误提示供用户重试', async () => {
    vi.mocked(identityApi.submitCampus).mockRejectedValue(
      new ApiError('提交失败，请稍后重试', 'NETWORK_ERROR'),
    )
    await open('campus')
    await fillCampus()
    await submit()
    expect(wrapper.text()).toContain('提交失败，请稍后重试')
    expect(
      (wrapper.get('input[placeholder="请输入学校名称"]').element as HTMLInputElement).value,
    ).toBe(` ${campusApplication.schoolName} `)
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
    expect(wrapper.text()).toContain('已认证')
    expect(wrapper.find('.ant-alert-success').exists()).toBe(false)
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
