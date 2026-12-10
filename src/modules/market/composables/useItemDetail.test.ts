import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, nextTick, ref } from 'vue'
import { createPinia } from 'pinia'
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
  const pinia = createPinia()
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
  wrapper = mount(
    defineComponent({
      setup() {
        detail = useItemDetail(
          computed(() => routeId.value),
          computed(() => demoMode.value),
        )
        return () => null
      },
    }),
    { global: { plugins: [pinia] } },
  )
})
afterEach(() => wrapper.unmount())

describe('商品详情与下单', () => {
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
    detail.openPurchase()
    await detail.submitOrder()
    expect(detail.purchaseOpen.value).toBe(true)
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
      if (state === 'off-shelf') detail.item.value!.onSale = false
      detail.openPurchase()
      await detail.submitOrder()
      expect(detail.purchaseBlock.value).not.toBe('')
      expect(detail.purchaseOpen.value).toBe(false)
      expect(orderApi.create).not.toHaveBeenCalled()
    },
  )

  it('面交地点去空白并限制长度，重复点击只创建一次，成功使用真实订单号', async () => {
    await flushPromises()
    detail.location.value = '   '
    await detail.submitOrder()
    expect(orderApi.create).not.toHaveBeenCalled()
    detail.location.value = '地'.repeat(256)
    await detail.submitOrder()
    expect(orderApi.create).not.toHaveBeenCalled()
    detail.location.value = ' 图书馆北门 '
    await Promise.all([detail.submitOrder(), detail.submitOrder()])
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(orderApi.create).toHaveBeenCalledWith(42, {
      meetupLocation: '图书馆北门',
    })
    expect(detail.createdOrder.value).toMatchObject({
      number: 'CO-real-5',
      id: 5,
      price: 360,
      deadline: '2026-12-07 20:30:00',
    })
    await detail.submitOrder()
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(paymentApi.page).toHaveBeenCalledWith(5, expect.any(AbortSignal))
    expect(detail.paymentState.value).toBe('pending')
  })

  it('下单冲突显示后端错误，不伪造成功并保留地点', async () => {
    await flushPromises()
    vi.mocked(orderApi.create).mockRejectedValueOnce(
      new ApiError('商品已有进行中的订单', 'RESOURCE_CONFLICT', 409),
    )
    detail.location.value = '教学楼大厅'
    await detail.submitOrder()
    expect(detail.actionError.value).toBe('商品已有进行中的订单')
    expect(detail.createdOrder.value).toBeNull()
    expect(detail.location.value).toBe('教学楼大厅')
    expect(detail.submitting.value).toBe(false)
    expect(vi.mocked(openPaymentWindow).mock.results[0]?.value.close).toHaveBeenCalled()
  })

  it('弹窗被拦截时不创建订单，保留面交地点供重试', async () => {
    await flushPromises()
    vi.mocked(openPaymentWindow).mockImplementationOnce(() => {
      throw new ApiError('请允许弹出窗口', 'PAYMENT_WINDOW_BLOCKED')
    })
    await detail.submitOrder()
    expect(orderApi.create).not.toHaveBeenCalled()
    expect(detail.actionError.value).toBe('请允许弹出窗口')
    expect(detail.createdOrder.value).toBeNull()
  })

  it('支付请求失败后保留已创建的订单，再次支付不重复下单', async () => {
    await flushPromises()
    vi.mocked(paymentApi.page).mockRejectedValueOnce(new ApiError('沙箱连接失败', 'NETWORK_ERROR'))
    await detail.submitOrder()
    expect(detail.createdOrder.value).toMatchObject({ id: 5, price: 360 })
    expect(detail.paymentError.value).toBe('沙箱连接失败')
    detail.retryPayment()
    await flushPromises()
    expect(orderApi.create).toHaveBeenCalledTimes(1)
    expect(paymentApi.page).toHaveBeenCalledTimes(2)
    expect(detail.paymentState.value).toBe('pending')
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
    const request = detail.submitOrder()
    auth.clearSession()
    resolve(result)
    await request
    expect(detail.createdOrder.value).toBeNull()
    expect(paymentApi.page).not.toHaveBeenCalled()
    expect(vi.mocked(openPaymentWindow).mock.results[0]?.value.close).toHaveBeenCalled()
  })

  it('退出登录清除真实收藏状态并阻止下单', async () => {
    await flushPromises()
    auth.clearSession()
    await nextTick()
    expect(detail.favoriteReady.value).toBe(false)
    expect(detail.purchaseBlock.value).toBe('登录后购买')
  })
})
