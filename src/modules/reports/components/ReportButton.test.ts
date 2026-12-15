import { afterEach, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import MockAdapter from 'axios-mock-adapter'
import { useAuthStore } from '@/modules/auth'
import { httpClient } from '@/services/http/client'
import type { ReportTarget } from '../model/report.mapper'
import ReportButton from './ReportButton.vue'

const mock = new MockAdapter(httpClient)
const path = '/business/reports'
let wrapper: VueWrapper

afterEach(() => {
  wrapper.unmount()
  mock.reset()
})

async function render(targetType: ReportTarget) {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.token = 'test-session'
  auth.user = {
    id: 1,
    username: null,
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }],
  })
  const success = vi.spyOn(message, 'success').mockImplementation(vi.fn())
  wrapper = mount(ReportButton, {
    props: { targetType, targetId: 83, targetName: '测试对象' },
    global: {
      plugins: [pinia, router],
      stubs: {
        AModal: {
          props: ['title'],
          template:
            '<section>{{ title }}<slot/><button class="submit" @click="$emit(&quot;ok&quot;)">提交举报</button></section>',
        },
      },
    },
  })
  await wrapper.get('.report-button').trigger('click')
  return success
}

it.each(['ITEM', 'USER', 'ORDER'] as const)(
  '提交 %s 举报仅发送目标类型、数字 ID 和去除首尾空白的原因',
  async (type) => {
    mock.onPost(path).reply(200, { success: true, data: { id: 12 } })
    const success = await render(type)
    expect(wrapper.text()).toContain('测试对象')
    const input = wrapper.get('textarea')
    await input.setValue('字'.repeat(501))
    expect(input.element.value).toHaveLength(500)
    await input.setValue('   ')
    await wrapper.get('.submit').trigger('click')
    expect(mock.history.post).toHaveLength(0)
    await input.setValue('  信息不实  ')
    const submit = wrapper.get('.submit')
    await Promise.all([submit.trigger('click'), submit.trigger('click')])
    await flushPromises()
    expect(mock.history.post).toHaveLength(1)
    expect(JSON.parse(mock.history.post[0].data as string)).toEqual({
      targetType: type,
      targetId: 83,
      reason: '信息不实',
    })
    expect(success).toHaveBeenCalledOnce()
    expect(wrapper.find('textarea').exists()).toBe(false)
  },
)

it('后端拒绝重复举报时保留原因，切换目标后清除旧内容', async () => {
  const feedback = '该目标已有待处理举报，请勿重复提交'
  mock.onPost(path).reply(409, { success: false, message: feedback })
  await render('USER')
  await wrapper.get('textarea').setValue('冒用身份')
  await wrapper.get('.submit').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain(feedback)
  expect(wrapper.get('textarea').element.value).toBe('冒用身份')
  await wrapper.setProps({ targetId: 84 })
  expect(wrapper.find('textarea').exists()).toBe(false)
  await wrapper.get('.report-button').trigger('click')
  expect(wrapper.get('textarea').element.value).toBe('')
  expect(wrapper.text()).not.toContain(feedback)
})
