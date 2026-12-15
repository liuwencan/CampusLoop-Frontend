import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick, ref } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { useAuthStore } from '@/modules/auth'
import { itemApi } from '@/api/item/item.api'
import { favoriteApi } from '@/api/favorite/favorite.api'
import { orderApi } from '@/api/order/order.api'
import { paymentApi } from '@/api/payment/payment.api'
import { openPaymentWindow } from '@/modules/payment/services/payment-window'
import type { ItemDetailDto } from '@/api/item/item.dto'
import { ApiError } from '@/services/http/error'
import { useDemoBrowsingStore } from '@/modules/market/stores/demo-browsing.store'
import { marketRoutes } from '@/modules/market/routes'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useItemCheckout } from './useItemCheckout'
import { useItemDetail } from './useItemDetail'

vi.mock('@/api/item/item.api', () => ({ itemApi: { detail: vi.fn(), categories: vi.fn() } }))
vi.mock('@/api/favorite/favorite.api', () => ({
  favoriteApi: { list: vi.fn(), add: vi.fn(), remove: vi.fn() },
}))
vi.mock('@/api/order/order.api', () => ({ orderApi: { create: vi.fn() } }))
vi.mock('@/api/payment/payment.api', () => ({ paymentApi: { page: vi.fn(), status: vi.fn() } }))
vi.mock('@/modules/payment/services/payment-window', () => ({ openPaymentWindow: vi.fn() }))

const dto: ItemDetailDto = {
  id: 42,
  sellerId: 2,
  categoryId: 7,
  title: '无线键盘',
  description: '功能正常',
  price: 360,
  conditionLevel: '九九新',
  meetupLocation: '图书馆大厅',
  imageUrls: [],
  tradeMethod: 'MEETUP',
  status: 'ON_SALE',
}
let wrapper: VueWrapper
let pinia: ReturnType<typeof createPinia>
let checkout: ReturnType<typeof useItemCheckout>
let detail: ReturnType<typeof useItemDetail>
let auth: ReturnType<typeof useAuthStore>
let browsing: ReturnType<typeof useDemoBrowsingStore>
const routeId = ref('42')
const demoMode = ref(false)

beforeEach(() => {
  vi.resetAllMocks()
  routeId.value = '42'
  demoMode.value = false
  vi.mocked(itemApi.detail).mockResolvedValue(dto)
  vi.mocked(itemApi.categories).mockResolvedValue([
    { id: 7, name: '数码电子', sortOrder: 1, enabled: true },
  ])
  vi.mocked(favoriteApi.list).mockResolvedValue([])
  vi.mocked(openPaymentWindow).mockReturnValue({
    closed: false,
    render: vi.fn(),
    close: vi.fn(),
    focus: vi.fn(),
  })
  vi.mocked(paymentApi.page).mockResolvedValue({
    orderId: 5,
    orderNo: 'CO-real-5',
    formHtml: '<form></form>',
  })
  vi.mocked(orderApi.create).mockResolvedValue({
    id: 5,
    orderNo: 'CO-real-5',
    itemId: 42,
    orderAmount: '360.00',
    buyerId: 1,
    sellerId: 2,
    itemTitle: '无线键盘',
    itemDescription: '功能正常',
    itemImageUrls: [],
    itemPrice: 360,
    orderStatus: 'PENDING_PAYMENT',
    paymentStatus: 'UNPAID',
    paymentDeadlineAt: '2026-12-07T20:30:00',
    snapshot: null,
  })
  pinia = createPinia()
  auth = useAuthStore(pinia)
  auth.token = 'detail-session'
  auth.user = {
    id: 1,
    username: 'student',
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: 'VERIFIED',
    realVerification: 'VERIFIED',
  }
  browsing = useDemoBrowsingStore(pinia)
})
function render(setup: () => void) {
  wrapper = mount(
    defineComponent({
      setup() {
        setup()
        return () => null
      },
    }),
    { global: { plugins: [pinia] } },
  )
}
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

it('立即购买只跳转到确认订单页，提交有效面交地点后才下单并发起支付', async () => {
  const imageUrl = 'https://example.com/keyboard.png'
  vi.mocked(itemApi.detail).mockResolvedValue({ ...dto, imageUrls: [imageUrl] })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
  const placeholder = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...marketRoutes,
      { path: '/account', name: ROUTE_NAMES.account, component: placeholder },
      { path: '/users/:sellerId', name: ROUTE_NAMES.sellerProfile, component: placeholder },
      { path: '/orders/:id', name: ROUTE_NAMES.orderDetail, component: placeholder },
    ],
  })
  await router.push('/market/items/42')
  wrapper = mount(RouterView, {
    global: { plugins: [pinia, router], stubs: { MarketUserMenu: true, ItemImageGallery: true } },
  })
  await flushPromises()
  await wrapper.get('.item-actions .ant-btn-primary').trigger('click')
  await vi.waitFor(() => expect(wrapper.find('#location').exists()).toBe(true))
  expect(router.currentRoute.value.fullPath).toBe('/market/items/42/checkout')
  expect(wrapper.get<HTMLInputElement>('#location').element.value).toBe(dto.meetupLocation)
  expect(wrapper.get('.total').text()).toContain('¥360.00')
  expect(wrapper.get('.summary').text()).not.toContain('运费')
  expect(wrapper.get('.payment-note').text()).toBe('确认购买后将打开支付宝支付页面')
  expect(wrapper.get('.cover').attributes('type')).toBe('button')
  await wrapper.get('.cover').trigger('click')
  await vi.waitFor(() =>
    expect(document.querySelector('.ant-image-preview-img')?.getAttribute('src')).toBe(imageUrl),
  )
  const closePreview = document.querySelector<HTMLElement>(
    '.ant-image-preview-operations .anticon-close',
  )
  expect(closePreview).toBeTruthy()
  closePreview!.click()
  await flushPromises()
  expect(orderApi.create).not.toHaveBeenCalled()
  expect(openPaymentWindow).not.toHaveBeenCalled()
  await wrapper.get('#location').setValue('   ')
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  await vi.waitFor(() => expect(wrapper.text()).toContain('请输入校内面交地点'))
  expect(orderApi.create).not.toHaveBeenCalled()
  expect(openPaymentWindow).not.toHaveBeenCalled()
  await wrapper.get('#location').setValue(' 北门 ')
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  await vi.waitFor(() => expect(wrapper.text()).toContain('等待确认付款'))
  expect(orderApi.create).toHaveBeenCalledWith(42, { meetupLocation: '北门' })
  expect(paymentApi.page).toHaveBeenCalledWith(5, expect.any(AbortSignal))
  expect(wrapper.find('form').exists()).toBe(false)
})

describe('商品详情', () => {
  beforeEach(() =>
    render(() => {
      detail = useItemDetail(routeId, demoMode)
    }),
  )
  it('加载真实分类和商品，不伪造卖家认证或发布时间', async () => {
    await flushPromises()
    expect(detail.item.value).toMatchObject({
      id: 42,
      categoryLabel: '数码电子',
      sellerVerified: null,
      publishedAt: null,
      demo: false,
    })
    expect(detail.favoriteReady.value).toBe(true)
  })

  it('示例路由不会向真实商品发请求，并共享收藏与浏览记录', async () => {
    await flushPromises()
    vi.mocked(itemApi.detail).mockClear()
    demoMode.value = true
    routeId.value = '1'
    await flushPromises()
    await detail.toggleFavorite()
    expect(itemApi.detail).not.toHaveBeenCalled()
    expect(browsing.historyIds).toEqual([1])
    expect(browsing.favoriteIds).toEqual([1])
    expect(detail.item.value?.images).toHaveLength(4)
    expect(detail.purchaseBlock.value).toBe('')
    expect(orderApi.create).not.toHaveBeenCalled()
  })

  it('无效 ID 和未知示例显示不存在，不回退成其他商品', async () => {
    await flushPromises()
    routeId.value = 'not-an-id'
    await flushPromises()
    expect(detail.notFound.value).toBe(true)
    expect(detail.item.value).toBeNull()
    demoMode.value = true
    routeId.value = '999'
    await flushPromises()
    expect(detail.notFound.value).toBe(true)
  })

  it('区分 404 和网络故障，允许重试', async () => {
    await flushPromises()
    vi.mocked(itemApi.detail).mockRejectedValueOnce(
      new ApiError('已下架', 'RESOURCE_NOT_FOUND', 404),
    )
    await detail.load()
    expect(detail.notFound.value).toBe(true)
    vi.mocked(itemApi.detail).mockRejectedValueOnce(new ApiError('连接失败', 'NETWORK_ERROR'))
    await detail.load()
    expect(detail.failure.value).toBe('连接失败')
    expect(detail.notFound.value).toBe(false)
    await detail.load()
    expect(detail.item.value?.id).toBe(42)
  })

  it('快速切换商品会取消旧请求并忽略迟到结果', async () => {
    await flushPromises()
    let resolveOld!: (value: ItemDetailDto) => void
    vi.mocked(itemApi.detail).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve
        }),
    )
    const oldRequest = detail.load()
    const signal = vi.mocked(itemApi.detail).mock.calls.at(-1)?.[1]
    routeId.value = '43'
    vi.mocked(itemApi.detail).mockResolvedValueOnce({ ...dto, id: 43, title: '新的商品' })
    await flushPromises()
    resolveOld(dto)
    await oldRequest
    expect(signal?.aborted).toBe(true)
    expect(detail.item.value?.title).toBe('新的商品')
  })

  it('收藏失败保留原状态，重试成功后才更新', async () => {
    await flushPromises()
    detail.item.value!.favoriteCount = 0
    vi.mocked(favoriteApi.add).mockRejectedValueOnce(new ApiError('收藏失败', 'NETWORK_ERROR'))
    await detail.toggleFavorite()
    expect(detail.isFavorite.value).toBe(false)
    expect(detail.item.value?.favoriteCount).toBe(0)
    expect(detail.actionError.value).toBe('收藏失败')
    await detail.toggleFavorite()
    expect(detail.isFavorite.value).toBe(true)
    expect(detail.item.value?.favoriteCount).toBe(1)
    await detail.toggleFavorite()
    expect(favoriteApi.remove).toHaveBeenCalledWith(42)
    expect(detail.isFavorite.value).toBe(false)
    expect(detail.item.value?.favoriteCount).toBe(0)
  })

  it('收藏状态读取失败时先恢复状态，避免将已有收藏误判为未收藏', async () => {
    await flushPromises()
    vi.mocked(favoriteApi.list).mockRejectedValueOnce(new ApiError('网络异常', 'NETWORK_ERROR'))
    await detail.load()
    await flushPromises()
    expect(detail.favoriteReady.value).toBe(false)
    vi.mocked(favoriteApi.list).mockResolvedValueOnce([dto])
    await detail.toggleFavorite()
    expect(detail.isFavorite.value).toBe(true)
    expect(favoriteApi.add).not.toHaveBeenCalled()
    expect(favoriteApi.remove).not.toHaveBeenCalled()
  })

  it('退出登录清除真实收藏状态并阻止下单', async () => {
    await flushPromises()
    auth.clearSession()
    await nextTick()
    expect(detail.favoriteReady.value).toBe(false)
    expect(detail.purchaseBlock.value).toBe('登录后购买')
  })
})

describe('确认订单', () => {
  beforeEach(() =>
    render(() => {
      checkout = useItemCheckout(routeId, demoMode)
    }),
  )

  it('打开页面预填卖家地点，不读取收藏、不创建订单或打开支付窗口', async () => {
    await flushPromises()
    expect(checkout.location.value).toBe(dto.meetupLocation)
    expect(favoriteApi.list).not.toHaveBeenCalled()
    expect(orderApi.create).not.toHaveBeenCalled()
    expect(openPaymentWindow).not.toHaveBeenCalled()
    expect(paymentApi.page).not.toHaveBeenCalled()
  })

  it('切换到示例商品会清除上一个商品的订单和地点，且无法支付', async () => {
    await flushPromises()
    await checkout.submitOrder()
    expect(checkout.createdOrder.value?.id).toBe(5)
    demoMode.value = true
    routeId.value = '1'
    await flushPromises()
    expect(checkout.createdOrder.value).toBeNull()
    expect(checkout.paymentState.value).toBe('idle')
    expect(checkout.location.value).toBe(checkout.item.value?.location)
    await checkout.submitOrder()
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(openPaymentWindow).toHaveBeenCalledTimes(1)
  })

  it.each(['guest', 'unverified', 'banned', 'self', 'off-shelf'])(
    '%s 状态禁止创建真实订单',
    async (state) => {
      await flushPromises()
      if (state === 'guest') {
        auth.token = null
        auth.user = null
      }
      if (state === 'unverified') auth.user!.realVerification = 'PENDING'
      if (state === 'banned') auth.user!.accountStatus = 'BANNED'
      if (state === 'self') auth.user!.id = dto.sellerId
      if (state === 'off-shelf') checkout.item.value!.onSale = false
      await checkout.submitOrder()
      expect(checkout.purchaseBlock.value).not.toBe('')
      expect(orderApi.create).not.toHaveBeenCalled()
    },
  )

  it('面交地点去空白并限制长度，重复点击只创建一次，成功使用真实订单号', async () => {
    await flushPromises()
    checkout.location.value = '   '
    await checkout.submitOrder()
    expect(orderApi.create).not.toHaveBeenCalled()
    checkout.location.value = '地'.repeat(256)
    await checkout.submitOrder()
    expect(orderApi.create).not.toHaveBeenCalled()
    checkout.location.value = ' 图书馆北门 '
    await Promise.all([checkout.submitOrder(), checkout.submitOrder()])
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(orderApi.create).toHaveBeenCalledWith(42, {
      meetupLocation: '图书馆北门',
    })
    expect(checkout.createdOrder.value).toMatchObject({
      number: 'CO-real-5',
      id: 5,
      price: 360,
      deadline: '2026-12-07 20:30:00',
    })
    await checkout.submitOrder()
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(paymentApi.page).toHaveBeenCalledWith(5, expect.any(AbortSignal))
    expect(checkout.paymentState.value).toBe('pending')
  })

  it('下单冲突显示后端错误，不伪造成功并保留地点', async () => {
    await flushPromises()
    vi.mocked(orderApi.create).mockRejectedValueOnce(
      new ApiError('商品已有进行中的订单', 'RESOURCE_CONFLICT', 409),
    )
    checkout.location.value = '教学楼大厅'
    await checkout.submitOrder()
    expect(checkout.actionError.value).toBe('商品已有进行中的订单')
    expect(checkout.createdOrder.value).toBeNull()
    expect(checkout.location.value).toBe('教学楼大厅')
    expect(checkout.submitting.value).toBe(false)
    expect(vi.mocked(openPaymentWindow).mock.results[0]?.value.close).toHaveBeenCalled()
  })

  it('弹窗被拦截时不创建订单，保留面交地点供重试', async () => {
    await flushPromises()
    vi.mocked(openPaymentWindow).mockImplementationOnce(() => {
      throw new ApiError('请允许弹出窗口', 'PAYMENT_WINDOW_BLOCKED')
    })
    await checkout.submitOrder()
    expect(orderApi.create).not.toHaveBeenCalled()
    expect(checkout.actionError.value).toBe('请允许弹出窗口')
    expect(checkout.createdOrder.value).toBeNull()
  })

  it('支付请求失败后保留已创建的订单，再次支付不重复下单', async () => {
    await flushPromises()
    vi.mocked(paymentApi.page).mockRejectedValueOnce(new ApiError('沙箱连接失败', 'NETWORK_ERROR'))
    await checkout.submitOrder()
    expect(checkout.createdOrder.value).toMatchObject({ id: 5, price: 360 })
    expect(checkout.paymentError.value).toBe('沙箱连接失败')
    checkout.retryPayment()
    await flushPromises()
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(paymentApi.page).toHaveBeenCalledTimes(2)
    expect(checkout.paymentState.value).toBe('pending')
  })

  it('下单期间退出登录，不打开迟到订单的支付表单', async () => {
    await flushPromises()
    const result = await vi.mocked(orderApi.create).getMockImplementation()!(42, {
      meetupLocation: '图书馆',
    })
    let resolve!: (value: typeof result) => void
    vi.mocked(orderApi.create).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    const request = checkout.submitOrder()
    auth.clearSession()
    resolve(result)
    await request
    expect(checkout.createdOrder.value).toBeNull()
    expect(paymentApi.page).not.toHaveBeenCalled()
    expect(vi.mocked(openPaymentWindow).mock.results[0]?.value.close).toHaveBeenCalled()
  })
})
