import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { Modal } from 'ant-design-vue'
import { itemApi } from '@/api/item/item.api'
import type { MyItemDto } from '@/api/item/item.dto'
import { useAuthStore } from '@/modules/auth'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import MyListingsPanel from './MyListingsPanel.vue'

vi.mock('@/api/item/item.api', () => ({
  itemApi: { mine: vi.fn(), takeOff: vi.fn(), mineDetail: vi.fn(), relist: vi.fn() },
}))
const dto: MyItemDto = {
  id: 1,
  sellerId: 1,
  categoryId: 7,
  title: '校园键盘',
  description: '功能正常',
  price: 120,
  conditionLevel: '九成新',
  meetupLocation: '图书馆',
  imageUrls: [],
  tradeMethod: 'MEETUP',
  status: 'ON_SALE',
}
let wrapper: VueWrapper
beforeEach(() => {
  vi.resetAllMocks()
  const items: MyItemDto[] = [
    dto,
    { ...dto, id: 2, title: '审核商品', status: 'PENDING_REVIEW' },
    { ...dto, id: 3, title: '驳回商品', status: 'REJECTED', rejectionReason: '补充实拍图' },
    { ...dto, id: 4, title: '下架商品', status: 'OFF_SHELF' },
    { ...dto, id: 5, title: '已售商品', status: 'SOLD' },
  ]
  vi.mocked(itemApi.mine).mockImplementation(async (params = {}) =>
    items.filter(
      (item) =>
        (!params.status || item.status === params.status) &&
        (!params.keyword || `${item.title} ${item.meetupLocation}`.includes(params.keyword)),
    ),
  )
  vi.mocked(itemApi.takeOff).mockResolvedValue(undefined)
})
afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
})
async function render() {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.token = 'test-session'
  auth.user = {
    id: 1,
    displayName: '同学',
    username: 'student',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: 'VERIFIED',
    realVerification: 'VERIFIED',
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      {
        path: '/market/items/:id',
        name: ROUTE_NAMES.itemDetail,
        component: { template: '<div />' },
      },
      {
        path: '/market/items/:id/edit',
        name: ROUTE_NAMES.itemEdit,
        component: { template: '<div />' },
      },
      { path: '/market/publish', name: ROUTE_NAMES.publish, component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  wrapper = mount(MyListingsPanel, { global: { plugins: [pinia, router] } })
  await flushPromises()
}
describe('我的商品管理面板', () => {
  it('默认展示全部状态，编辑链接携带真实编号，支持状态筛选', async () => {
    await render()
    expect(wrapper.findAll('.listing-card')).toHaveLength(5)
    expect(wrapper.text()).toContain('补充实拍图')
    expect(wrapper.find('a[href="/market/items/1/edit"]').exists()).toBe(true)
    expect(wrapper.find('a[href="/market/items/2/edit"]').exists()).toBe(false)
    expect(wrapper.find('a[href="/market/items/5/edit"]').exists()).toBe(false)
    await wrapper.get('.listing-filters button:nth-child(3)').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.listing-card')).toHaveLength(1)
    expect(wrapper.get('.listing-card').text()).toContain('审核商品')
  })
  it('下架需确认，确认后调用真实接口并更新商品状态', async () => {
    const confirm = vi
      .spyOn(Modal, 'confirm')
      .mockReturnValue({ destroy: vi.fn(), update: vi.fn() })
    await render()
    await wrapper.get('button[aria-label="下架校园键盘"]').trigger('click')
    expect(itemApi.takeOff).not.toHaveBeenCalled()
    const dialog = confirm.mock.calls[0]?.[0]
    expect(dialog?.title).toBe('确认下架商品？')
    await dialog?.onOk?.()
    await flushPromises()
    expect(itemApi.takeOff).toHaveBeenCalledWith(1)
    expect(wrapper.get('.listing-card').text()).toContain('已下架')
    expect(wrapper.text()).toContain('商品已下架')
  })

  it('已下架与已售出独立请求，只有下架商品可以重新提交上架', async () => {
    await render()
    const tabs = wrapper.findAll('.listing-filters button')
    expect(tabs.map((tab) => tab.text().replace(/\s/g, ''))).toEqual([
      '全部',
      '在售中',
      '审核中',
      '已驳回',
      '已下架',
      '已售出',
    ])
    await tabs[4]!.trigger('click')
    await flushPromises()
    expect(itemApi.mine).toHaveBeenLastCalledWith({ status: 'OFF_SHELF' }, expect.any(AbortSignal))
    expect(wrapper.findAll('.listing-card')).toHaveLength(1)
    expect(wrapper.get('.listing-card').text()).toContain('重新上架')
    await tabs[5]!.trigger('click')
    await flushPromises()
    expect(itemApi.mine).toHaveBeenLastCalledWith({ status: 'SOLD' }, expect.any(AbortSignal))
    expect(wrapper.findAll('.listing-card')).toHaveLength(1)
    expect(wrapper.get('.listing-card').text()).toContain('已售商品')
    expect(wrapper.get('.listing-card').findAll('button')).toHaveLength(0)
  })
})
