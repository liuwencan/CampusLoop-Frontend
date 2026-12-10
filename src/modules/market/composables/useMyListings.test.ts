import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { itemApi } from '@/api/item/item.api'
import type { MyItemDto } from '@/api/item/item.dto'
import { useAuthStore } from '@/modules/auth'
import { ApiError } from '@/services/http/error'
import { useMyListings } from './useMyListings'

vi.mock('@/api/item/item.api', () => ({
  itemApi: { mine: vi.fn(), mineDetail: vi.fn(), takeOff: vi.fn(), relist: vi.fn() },
}))
const dto: MyItemDto = {
  id: 42,
  sellerId: 1,
  categoryId: 7,
  title: '校园键盘',
  description: '功能正常',
  price: 360,
  conditionLevel: '九九新',
  meetupLocation: '玉泉 · 图书馆',
  imageUrls: ['https://example.com/keyboard.png'],
  tradeMethod: 'MEETUP',
  status: 'ON_SALE',
}
let wrapper: VueWrapper | undefined
let listings: ReturnType<typeof useMyListings>
let auth: ReturnType<typeof useAuthStore>
function signIn(token = 'session'): void {
  auth.token = token
  auth.user = {
    id: 1,
    username: 'student',
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: 'VERIFIED',
    realVerification: 'VERIFIED',
  }
}
function start(): void {
  wrapper = mount(
    defineComponent({
      setup() {
        listings = useMyListings()
        return () => null
      },
    }),
  )
}
beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  auth = useAuthStore()
  auth.clearSession()
  vi.mocked(itemApi.mine).mockResolvedValue([dto])
  vi.mocked(itemApi.mineDetail).mockResolvedValue(dto)
  vi.mocked(itemApi.takeOff).mockResolvedValue(undefined)
  vi.mocked(itemApi.relist).mockResolvedValue({
    ...dto,
    status: 'PENDING_REVIEW',
  })
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.useRealTimers()
})

describe('我的发布', () => {
  it('游客预览五件商品，搜索与状态组合筛选，计数随上下架更新且不请求后端', async () => {
    start()
    expect(listings.counts.value).toEqual({
      all: 5,
      'on-sale': 2,
      pending: 1,
      rejected: 1,
      'off-shelf': 1,
      sold: 0,
    })
    listings.keyword.value = '  MX KEYS '
    expect(listings.visibleItems.value.map((item) => item.id)).toEqual([1])
    listings.keyword.value = ' 玉泉 '
    listings.filter.value = 'rejected'
    expect(listings.visibleItems.value.map((item) => item.id)).toEqual([7])
    listings.resetFilters()
    await listings.toggleShelf(1)
    expect(listings.counts.value['on-sale']).toBe(1)
    expect(listings.counts.value['off-shelf']).toBe(2)
    await listings.toggleShelf(1)
    expect(listings.counts.value.pending).toBe(2)
    expect(listings.feedback.value).toContain('等待审核')
    expect(itemApi.mine).not.toHaveBeenCalled()
    expect(itemApi.takeOff).not.toHaveBeenCalled()
    expect(itemApi.relist).not.toHaveBeenCalled()
  })

  it('真实状态优先显示已售出及审核结果，保留驳回原因，空列表不回退到示例', async () => {
    signIn()
    vi.mocked(itemApi.mine).mockResolvedValue([
      dto,
      {
        ...dto,
        id: 43,
        status: 'REJECTED',
        rejectionReason: '请补充实拍图',
      },
      { ...dto, id: 44, status: 'PENDING_REVIEW' },
      { ...dto, id: 45, status: 'SOLD' },
    ])
    start()
    await flushPromises()
    expect(listings.items.value.map((item) => item.status)).toEqual([
      'on-sale',
      'rejected',
      'pending',
      'sold',
    ])
    expect(listings.items.value[1]?.rejectionReason).toBe('请补充实拍图')
    listings.filter.value = 'sold'
    await flushPromises()
    expect(listings.visibleItems.value.map((item) => item.id)).toEqual([45])
    vi.mocked(itemApi.mine).mockResolvedValue([])
    await listings.load()
    expect(listings.items.value).toEqual([])
    expect(listings.isDemo.value).toBe(false)
  })

  it('失败不伪造下架成功；同一商品重复点击只发一个请求', async () => {
    signIn()
    start()
    await flushPromises()
    let reject!: (reason: Error) => void
    vi.mocked(itemApi.takeOff).mockImplementation(
      () =>
        new Promise((_, fail) => {
          reject = fail
        }),
    )
    const action = listings.toggleShelf(42)
    await listings.toggleShelf(42)
    expect(itemApi.takeOff).toHaveBeenCalledTimes(1)
    reject(new ApiError('商品状态已变更', 'ITEM_STATE_CONFLICT'))
    await action
    expect(listings.items.value[0]?.status).toBe('on-sale')
    expect(listings.actionError.value).toBe('商品状态已变更')
    expect(listings.feedback.value).toBe('')
    expect(listings.busyIds.value).toEqual([])
  })

  it('重新上架携带完整商品资料，使用服务端返回的待审核状态', async () => {
    signIn()
    vi.mocked(itemApi.mine).mockResolvedValue([{ ...dto, status: 'OFF_SHELF' }])
    start()
    await flushPromises()
    await listings.toggleShelf(42)
    expect(itemApi.relist).toHaveBeenCalledWith(42, {
      categoryId: 7,
      title: dto.title,
      description: dto.description,
      price: 360,
      conditionLevel: dto.conditionLevel,
      meetupLocation: dto.meetupLocation,
      imageUrls: dto.imageUrls,
    })
    expect(listings.items.value[0]?.status).toBe('pending')
    await listings.toggleShelf(42)
    expect(itemApi.relist).toHaveBeenCalledTimes(1)
  })

  it('登录后接口不可用明确报错，不展示示例冒充真实发布', async () => {
    signIn()
    vi.mocked(itemApi.mine).mockRejectedValue(new ApiError('Not found', 'NOT_FOUND', 404))
    start()
    await flushPromises()
    expect(listings.failure.value).toBe('Not found')
    expect(listings.items.value).toEqual([])
    expect(listings.loading.value).toBe(false)
  })

  it.each([
    ['on-sale', 'ON_SALE'],
    ['pending', 'PENDING_REVIEW'],
    ['rejected', 'REJECTED'],
    ['off-shelf', 'OFF_SHELF'],
    ['sold', 'SOLD'],
  ] as const)('切换 %s 页签发送 %s，全部页签移除状态', async (filter, status) => {
    signIn()
    // 查询本人商品不要求双认证通过。
    if (auth.user) auth.user.campusVerification = null
    start()
    await flushPromises()
    expect(itemApi.mine).toHaveBeenLastCalledWith({}, expect.any(AbortSignal))
    listings.filter.value = filter
    await flushPromises()
    expect(itemApi.mine).toHaveBeenLastCalledWith({ status }, expect.any(AbortSignal))
    listings.filter.value = 'all'
    await flushPromises()
    expect(itemApi.mine).toHaveBeenLastCalledWith({}, expect.any(AbortSignal))
  })

  it('关键词去除首尾空格，防抖查询并与状态组合，清空时移除参数', async () => {
    vi.useFakeTimers()
    signIn()
    start()
    await flushPromises()
    listings.filter.value = 'off-shelf'
    await flushPromises()
    vi.mocked(itemApi.mine).mockClear()
    vi.mocked(itemApi.mine).mockResolvedValue([{ ...dto, status: 'OFF_SHELF' }])
    listings.keyword.value = ' 图 '
    listings.keyword.value = ' 图书馆 '
    expect(itemApi.mine).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    expect(itemApi.mine).toHaveBeenCalledTimes(1)
    expect(itemApi.mine).toHaveBeenLastCalledWith(
      { status: 'OFF_SHELF', keyword: '图书馆' },
      expect.any(AbortSignal),
    )
    listings.keyword.value = ' '
    await vi.advanceTimersByTimeAsync(300)
    expect(itemApi.mine).toHaveBeenLastCalledWith({ status: 'OFF_SHELF' }, expect.any(AbortSignal))
  })

  it('新筛选会取消旧请求，迟到结果不会覆盖当前页签', async () => {
    signIn()
    let resolve!: (items: MyItemDto[]) => void
    vi.mocked(itemApi.mine).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    start()
    const oldSignal = vi.mocked(itemApi.mine).mock.calls[0]?.[1]
    vi.mocked(itemApi.mine).mockResolvedValue([{ ...dto, status: 'SOLD' }])
    listings.filter.value = 'sold'
    await flushPromises()
    expect(oldSignal?.aborted).toBe(true)
    resolve([dto])
    await flushPromises()
    expect(listings.items.value[0]?.status).toBe('sold')
  })

  it('超长关键词不请求接口，400 和 401 显示后端错误且不回退示例', async () => {
    vi.useFakeTimers()
    signIn()
    start()
    await flushPromises()
    vi.mocked(itemApi.mine).mockClear()
    listings.keyword.value = '字'.repeat(256)
    await vi.advanceTimersByTimeAsync(300)
    expect(itemApi.mine).not.toHaveBeenCalled()
    expect(listings.failure.value).toContain('255')
    for (const [code, status, message] of [
      ['INVALID_ARGUMENT', 400, '参数不合法'],
      ['AUTH_NOT_LOGIN', 401, '请先登录'],
    ] as const) {
      vi.mocked(itemApi.mine).mockRejectedValue(new ApiError(message, code, status))
      listings.keyword.value = '键盘'
      await listings.load()
      expect(listings.failure.value).toBe(message)
      expect(listings.items.value).toEqual([])
      expect(listings.isDemo.value).toBe(false)
    }
  })

  it('切换账号后忽略旧账号的迟到列表和操作结果', async () => {
    signIn()
    let resolve!: (items: MyItemDto[]) => void
    vi.mocked(itemApi.mine).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    start()
    signIn('new-session')
    await flushPromises()
    resolve([{ ...dto, id: 99 }])
    await flushPromises()
    expect(listings.items.value.map((item) => item.id)).toEqual([42])
    let finish!: () => void
    vi.mocked(itemApi.takeOff).mockImplementation(
      () =>
        new Promise((done) => {
          finish = done
        }),
    )
    const action = listings.toggleShelf(42)
    auth.clearSession()
    finish()
    await action
    expect(listings.items.value).toHaveLength(5)
    expect(listings.feedback.value).toBe('')
  })
})
