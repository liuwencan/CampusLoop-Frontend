import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import MockAdapter from 'axios-mock-adapter'
import type { ReportDto } from '@/api/report/report.dto'
import { useAuthStore } from '@/modules/auth'
import { httpClient } from '@/services/http/client'
import ReportsPanel from './ReportsPanel.vue'

const mock = new MockAdapter(httpClient)
const path = '/business/reports'
const report: ReportDto = {
  id: 8,
  reporterId: 1,
  targetType: 'ITEM',
  targetId: 1001,
  reason: '商品描述不符',
  status: 'PENDING',
  handleReason: null,
  handledAt: null,
  createdAt: '2026-12-14T10:00:00',
  updatedAt: '2026-12-14T10:00:00',
}
function result(data: ReportDto[], totalCount = data.length) {
  return {
    success: true,
    data,
    totalCount,
    pageNo: 1,
    pageSize: 20,
    totalPage: Math.ceil(totalCount / 20),
  }
}
let wrapper: VueWrapper
beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() })),
  )
})
afterEach(() => {
  wrapper.unmount()
  mock.reset()
  vi.unstubAllGlobals()
})
async function render() {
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
  wrapper = mount(ReportsPanel, { global: { plugins: [pinia] } })
  await flushPromises()
  return auth
}

describe('我的举报', () => {
  it('按页请求本人记录，切换状态回到第一页，全部不传状态', async () => {
    mock.onGet(path).reply(200, result([report], 21))
    await render()
    expect(wrapper.get('article').text()).toContain('商品 #1001')
    expect(wrapper.text()).toContain('共 21 条举报')
    expect(mock.history.get[0].params).toEqual({ pageNo: 1, pageSize: 20 })
    await wrapper.get('.ant-pagination-item-2').trigger('click')
    await flushPromises()
    expect(mock.history.get.at(-1)?.params).toEqual({ pageNo: 2, pageSize: 20 })
    const tabs = wrapper.findAll('.report-tabs button')
    expect(tabs.map((tab) => tab.text().replaceAll(' ', ''))).toEqual([
      '全部',
      '待处理',
      '已处理',
      '已驳回',
    ])
    for (const [index, status] of ['PENDING', 'RESOLVED', 'REJECTED'].entries()) {
      await tabs[index + 1].trigger('click')
      await flushPromises()
      expect(mock.history.get.at(-1)?.params).toEqual({ pageNo: 1, pageSize: 20, status })
    }
  })

  it('详情失败后可原地重试，展示最新状态、管理员意见及处理时间', async () => {
    mock.onGet(path).reply(200, result([report]))
    mock
      .onGet(path + '/8')
      .replyOnce(503, { message: '详情暂不可用' })
      .onGet(path + '/8')
      .reply(200, {
        success: true,
        data: {
          ...report,
          status: 'RESOLVED',
          handleReason: '已下架商品',
          handledAt: '2026-12-15T14:30:00',
        },
      })
    await render()
    expect(mock.history.get).toHaveLength(1)
    await wrapper.get('.report-summary button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('详情暂不可用')
    await wrapper.get('.report-detail button').trigger('click')
    await flushPromises()
    expect(wrapper.get('article .ant-tag').text()).toBe('已处理')
    expect(wrapper.get('.report-detail').text()).toContain('已下架商品')
    expect(wrapper.text()).toContain('2026-12-15 14:30:00')
    await wrapper.get('.report-summary button').trigger('click')
    expect(wrapper.find('.report-detail').exists()).toBe(false)
  })

  it('列表错误可重试，切换账号后清除旧数据和展开项', async () => {
    mock
      .onGet(path)
      .replyOnce(500, { message: '暂时无法读取记录' })
      .onGet(path)
      .replyOnce(200, result([{ ...report, targetType: 'USER' }]))
      .onGet(path)
      .reply(200, result([]))
    mock.onGet(path + '/8').reply(200, { success: true, data: { ...report, targetType: 'USER' } })
    const auth = await render()
    expect(wrapper.text()).toContain('暂时无法读取记录')
    await wrapper.get('.ant-alert button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('用户 #1001')
    await wrapper.get('.report-summary button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('等待管理员处理')
    auth.token = 'another-test-session'
    auth.user = { ...auth.user!, id: 2 }
    await flushPromises()
    expect(wrapper.text()).not.toContain('商品描述不符')
    expect(wrapper.text()).toContain('暂无举报记录')
  })
})
