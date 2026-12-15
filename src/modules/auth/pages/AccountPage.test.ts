import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { itemApi } from '@/api/item/item.api'
import { historyApi } from '@/api/history/history.api'
import { reportApi } from '@/api/report/report.api'
import { identityApi } from '@/api/identity/identity.api'
import type { ItemDetailDto } from '@/api/item/item.dto'
import { useAuthStore } from '@/modules/auth'
import { authRoutes } from '@/modules/auth/routes'
import { ReportButton } from '@/modules/reports'
import ItemDetailPage from '@/modules/market/pages/ItemDetailPage.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import AccountPage from './AccountPage.vue'

vi.mock('@/api/item/item.api', () => ({
  itemApi: { list: vi.fn(), detail: vi.fn(), categories: vi.fn(), mine: vi.fn() },
}))
vi.mock('@/api/favorite/favorite.api', () => ({ favoriteApi: { list: async () => [] } }))
vi.mock('@/api/history/history.api', () => ({ historyApi: { list: vi.fn(), clear: vi.fn() } }))
vi.mock('@/api/report/report.api', () => ({ reportApi: { list: vi.fn(), detail: vi.fn() } }))
vi.mock('@/api/identity/identity.api', () => ({
  identityApi: { campusStatus: vi.fn(), realStatus: vi.fn() },
}))

const item: ItemDetailDto = {
  id: 42,
  sellerId: 2,
  sellerNickname: '卖家B',
  sellerAvatarUrl: 'https://example.com/seller-b.png',
  categoryId: 1,
  title: '卖家的键盘',
  description: '功能正常',
  price: 120,
  conditionLevel: '九成新',
  imageUrls: [],
  tradeMethod: 'MEETUP',
  status: 'ON_SALE',
}
let wrapper: VueWrapper | undefined

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }),
  )
  vi.mocked(itemApi.detail).mockResolvedValue(item)
  vi.mocked(itemApi.categories).mockResolvedValue([])
  vi.mocked(itemApi.list).mockImplementation(async (query) => ({
    success: true,
    message: null,
    errorCode: null,
    data: [{ ...item, meetupLocation: null, sellerId: query.sellerId!, status: query.status! }],
    pageNo: query.pageNo,
    pageSize: query.pageSize,
    totalCount: 1,
    totalPage: 1,
  }))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.unstubAllGlobals()
})

async function render(path: string, guest = false) {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.clearSession()
  if (!guest) {
    auth.token = 'test-session'
    auth.user = {
      id: 1,
      displayName: '买家A',
      username: 'buyer-a',
      avatarUrl: 'https://example.com/buyer-a.png',
      role: 'USER',
      accountStatus: 'ACTIVE',
      campusVerification: 'VERIFIED',
      realVerification: 'VERIFIED',
    }
  }
  const placeholder = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...authRoutes.map((route) => ({
        path: route.path,
        name: route.name,
        meta: route.meta,
        component: AccountPage,
      })),
      { path: '/market', name: ROUTE_NAMES.market, component: placeholder },
      { path: '/market/publish', name: ROUTE_NAMES.publish, component: placeholder },
      { path: '/market/items/:id', name: ROUTE_NAMES.itemDetail, component: ItemDetailPage },
      { path: '/market/demo/:id', name: ROUTE_NAMES.demoItemDetail, component: ItemDetailPage },
    ],
  })
  await router.push(path)
  wrapper = mount(RouterView, {
    global: {
      plugins: [pinia, router],
      stubs: {
        MarketUserMenu: true,
        IdentityVerificationDialog: true,
        ChangePasswordDialog: true,
        ItemImageGallery: true,
      },
    },
  })
  await flushPromises()
  return { router, auth }
}

function expectPublicProfile(): void {
  expect(wrapper!.get('#profile-title').text()).toBe('卖家B')
  expect(wrapper!.get('.profile-avatar img').attributes('src')).toBe(item.sellerAvatarUrl)
  expect(wrapper!.findAll('.side-link').map((link) => link.text())).toEqual(['个人主页'])
  expect(wrapper!.get('.side-navigation').text()).not.toContain('足迹')
  expect(wrapper!.find('.profile-details').exists()).toBe(false)
  expect(wrapper!.find('.profile-handle').exists()).toBe(false)
  expect(wrapper!.text()).not.toContain('买家A')
  expect(wrapper!.text()).not.toContain('已认证')
  expect(wrapper!.find('change-password-dialog-stub').exists()).toBe(false)
  expect(identityApi.campusStatus).not.toHaveBeenCalled()
  expect(identityApi.realStatus).not.toHaveBeenCalled()
  expect(itemApi.mine).not.toHaveBeenCalled()
  expect(historyApi.list).not.toHaveBeenCalled()
  expect(reportApi.list).not.toHaveBeenCalled()
}

describe('卖家主页与本人主页的可见边界', () => {
  it('点击商品详情的卖家头像进入对方主页，并可从主页商品返回详情', async () => {
    const { router, auth } = await render('/market/items/42')
    expect(wrapper!.getComponent(ReportButton).props()).toMatchObject({
      targetType: 'ITEM',
      targetId: 42,
    })
    expect(wrapper!.get('a.seller-profile-link').attributes('href')).toBe('/users/2')
    await wrapper!.get('.seller-profile-link .ant-avatar').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe(ROUTE_NAMES.sellerProfile)
    expect(wrapper!.getComponent(ReportButton).props()).toMatchObject({
      targetType: 'USER',
      targetId: 2,
    })
    expectPublicProfile()
    expect(itemApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ sellerId: 2, status: 'ON_SALE' }),
      expect.any(AbortSignal),
    )
    expect(auth.user?.id).toBe(1)
    await wrapper!.get('.profile-product-card a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe(ROUTE_NAMES.itemDetail)
  })

  it.each(['profile', 'reports', 'orders', 'favorites', 'history', 'listings'])(
    '手动添加 panel=%s 仍只能查看他人的公开主页',
    async (panel) => {
      await render(`/users/2?panel=${panel}`)
      expectPublicProfile()
    },
  )

  it('游客也可以查看公开主页', async () => {
    const { router } = await render('/users/2', true)
    expectPublicProfile()
    await wrapper!.get('.report-button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe(ROUTE_NAMES.login)
    expect(router.currentRoute.value.query.redirect).toBe('/users/2')
  })

  it.each(['/account', '/users/1'])('本人访问 %s 保留全部个人导航', async (path) => {
    await render(path)
    expect(wrapper!.get('#profile-title').text()).toBe('买家A')
    expect(wrapper!.find('.report-button').exists()).toBe(false)
    expect(wrapper!.get('.profile-handle').text()).toBe('@buyer-a')
    expect(wrapper!.findAll('.side-navigation > *').map((entry) => entry.text())).toEqual([
      '个人中心',
      '个人主页',
      '个人资料',
      '我的举报',
      '我的交易',
      '我的商品',
      '我的订单',
      '足迹',
      '我的收藏',
      '浏览记录',
      '返回市场',
    ])
    expect(wrapper!.text()).toContain('已认证')
  })

  it('从收藏切换到浏览记录时保留个人中心导航，右侧直接展示最近浏览列表', async () => {
    vi.mocked(historyApi.list).mockResolvedValue([item])
    const { router } = await render('/account?panel=favorites')
    const sidebar = wrapper!.get('.profile-sidebar').element
    const navigation = wrapper!.findAll('button.side-link')
    expect(historyApi.list).not.toHaveBeenCalled()
    await navigation.find((button) => button.text() === '浏览记录')!.trigger('click')
    await vi.waitFor(() =>
      expect(wrapper!.find('#profile-content .history-card').exists()).toBe(true),
    )
    expect(router.currentRoute.value.fullPath).toBe('/account?panel=history')
    expect(wrapper!.get('.profile-sidebar').element).toBe(sidebar)
    expect(wrapper!.get('.side-link.active').text()).toBe('浏览记录')
    expect(wrapper!.get('.history-card').text()).toContain(item.title)
    expect(wrapper!.get('.history-card a').attributes('href')).toBe('/market/items/42')
    const history = wrapper!.get('#history-content')
    expect(history.get('.group-heading').text()).toContain('最近浏览')
    expect(history.find('input').exists()).toBe(false)
    expect(history.text()).not.toContain('清空全部记录')
    await navigation.find((button) => button.text() === '我的收藏')!.trigger('click')
    await vi.waitFor(() => expect(wrapper!.find('#favorites-content').exists()).toBe(true))
    expect(wrapper!.find('#history-content').exists()).toBe(false)
  })

  it('点击我的举报仅切换右侧面板，并按需查询本人举报', async () => {
    vi.mocked(reportApi.list).mockResolvedValue({
      success: true,
      message: null,
      errorCode: null,
      data: [],
      pageNo: 1,
      pageSize: 20,
      totalCount: 0,
      totalPage: 0,
    })
    const { router } = await render('/account')
    const sidebar = wrapper!.get('.profile-sidebar').element
    expect(reportApi.list).not.toHaveBeenCalled()
    await wrapper!
      .findAll('button.side-link')
      .find((button) => button.text() === '我的举报')!
      .trigger('click')
    await vi.waitFor(() =>
      expect(wrapper!.get('#profile-content #reports-content').text()).toContain('暂无举报记录'),
    )
    expect(router.currentRoute.value.fullPath).toBe('/account?panel=reports')
    expect(wrapper!.get('.profile-sidebar').element).toBe(sidebar)
    expect(wrapper!.get('.side-link.active').text()).toBe('我的举报')
    expect(reportApi.list).toHaveBeenCalledTimes(1)
  })

  it('点击自己商品的头像进入本人主页', async () => {
    vi.mocked(itemApi.detail).mockResolvedValue({ ...item, sellerId: 1, sellerNickname: '买家A' })
    const { router } = await render('/market/items/42')
    expect(wrapper!.find('.report-button').exists()).toBe(false)
    await wrapper!.get('.seller-profile-link').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe(ROUTE_NAMES.account)
    expect(wrapper!.findAll('.side-link')).toHaveLength(8)
  })

  it('从本人主页切到其他卖家时隐藏导航，并重新按卖家 ID 查询商品', async () => {
    const { router } = await render('/account')
    await router.push('/users/2?panel=profile')
    await flushPromises()
    expectPublicProfile()
    await router.push('/users/3')
    await flushPromises()
    expect(itemApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ sellerId: 3 }),
      expect.any(AbortSignal),
    )
  })

  it('示例商品不链接到真实卖家主页', async () => {
    await render('/market/demo/1')
    expect(wrapper!.find('.report-button').exists()).toBe(false)
    expect(wrapper!.find('a.seller-profile-link').exists()).toBe(false)
  })
})
