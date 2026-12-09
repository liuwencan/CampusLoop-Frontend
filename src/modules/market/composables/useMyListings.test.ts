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
  itemApi: { mine: vi.fn(), detail: vi.fn(), takeOff: vi.fn(), relist: vi.fn() },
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
  contactVisibility: 'PARTICIPANTS',
  imageUrls: ['https://example.com/keyboard.png'],
  tradeMethod: 'MEETUP',
  auditStatus: 'APPROVED',
  itemStatus: 'ON_SALE',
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
  vi.mocked(itemApi.detail).mockResolvedValue(dto)
  vi.mocked(itemApi.takeOff).mockResolvedValue(undefined)
  vi.mocked(itemApi.relist).mockResolvedValue({
    ...dto,
    auditStatus: 'PENDING',
    itemStatus: 'OFF_SHELF',
  })
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('我的发布', () => {
  it('游客预览五件商品，搜索与状态组合筛选，计数随上下架更新且不请求后端', async () => {
    start()
    expect(listings.counts.value).toEqual({
      all: 5,
      'on-sale': 2,
      pending: 1,
      rejected: 1,
      inactive: 1,
    })
    listings.keyword.value = '  MX KEYS '
    expect(listings.visibleItems.value.map((item) => item.id)).toEqual([1])
    listings.keyword.value = ' 玉泉 '
    listings.filter.value = 'rejected'
    expect(listings.visibleItems.value.map((item) => item.id)).toEqual([7])
    listings.resetFilters()
    await listings.toggleShelf(1)
    expect(listings.counts.value['on-sale']).toBe(1)
    expect(listings.counts.value.inactive).toBe(2)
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
        itemStatus: 'OFF_SHELF',
        auditStatus: 'REJECTED',
        rejectionReason: '请补充实拍图',
      },
      { ...dto, id: 44, itemStatus: 'OFF_SHELF', auditStatus: 'PENDING' },
      { ...dto, id: 45, itemStatus: 'SOLD', auditStatus: 'PENDING' },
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
    listings.filter.value = 'inactive'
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
    vi.mocked(itemApi.mine).mockResolvedValue([{ ...dto, itemStatus: 'OFF_SHELF' }])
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
      contactVisibility: dto.contactVisibility,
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
    expect(listings.failure.value).toContain('接口暂未开放')
    expect(listings.items.value).toEqual([])
    expect(listings.loading.value).toBe(false)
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
