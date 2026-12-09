import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { favoriteApi } from '@/api/favorite/favorite.api'
import type { ItemDetailDto } from '@/api/item/item.dto'
import { useAuthStore } from '@/modules/auth'
import { useDemoBrowsingStore } from '@/modules/market'
import { ApiError } from '@/services/http/error'
import { useFavorites } from './useFavorites'

vi.mock('@/api/favorite/favorite.api', () => ({
  favoriteApi: { list: vi.fn(), remove: vi.fn() },
}))

const dto: ItemDetailDto = {
  id: 42,
  sellerId: 2,
  categoryId: 7,
  title: 'iPad Air 校园平板',
  description: '功能正常',
  price: 2850,
  conditionLevel: '九五新',
  meetupLocation: '玉泉 · 图书馆门口',
  contactVisibility: 'PARTICIPANTS',
  imageUrls: ['https://example.com/ipad.png'],
  tradeMethod: 'MEETUP',
  auditStatus: 'APPROVED',
  itemStatus: 'ON_SALE',
}
let wrapper: VueWrapper | undefined
let favorites: ReturnType<typeof useFavorites>
let auth: ReturnType<typeof useAuthStore>
let browsing: ReturnType<typeof useDemoBrowsingStore>

function signIn(token = 'favorites-session', id = 1): void {
  auth.token = token
  auth.user = {
    id,
    username: 'student',
    displayName: '陈同学',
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
        favorites = useFavorites()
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
  browsing = useDemoBrowsingStore()
  vi.mocked(favoriteApi.list).mockResolvedValue([dto])
  vi.mocked(favoriteApi.remove).mockResolvedValue(undefined)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('我的收藏', () => {
  it('未登录只展示四件示例，示例移除与市场状态同步，回到页面不会恢复已移除商品', async () => {
    start()
    expect(favorites.isDemo.value).toBe(true)
    expect(favorites.total.value).toBe(4)
    expect(favoriteApi.list).not.toHaveBeenCalled()
    await favorites.remove(favorites.products.value[0]!)
    expect(favorites.total.value).toBe(3)
    expect(browsing.favoriteIds).not.toContain(1)
    await favorites.load()
    expect(favorites.total.value).toBe(3)
    expect(favoriteApi.remove).not.toHaveBeenCalled()
    browsing.toggleFavorite(1)
    expect(favorites.total.value).toBe(4)
  })

  it('保留市场中主动选择的示例收藏，不额外插入预设商品', () => {
    browsing.toggleFavorite(5)
    start()
    expect(favorites.products.value.map((product) => product.id)).toEqual([5])
  })

  it('组合搜索标题、地点及状态，筛选不会改变总收藏数', async () => {
    signIn()
    vi.mocked(favoriteApi.list).mockResolvedValue([
      dto,
      { ...dto, id: 43, title: '校园通勤车', itemStatus: 'SOLD' },
      { ...dto, id: 44, title: '旧教材', itemStatus: 'OFF_SHELF' },
      { ...dto, id: 45, title: '待审核平板', auditStatus: 'PENDING' },
    ])
    start()
    await flushPromises()
    expect(favorites.isDemo.value).toBe(false)
    expect(favorites.products.value[0]?.image).toBe('https://example.com/ipad.png')
    favorites.keyword.value = '  IPAD '
    expect(favorites.visibleProducts.value.map((p) => p.id)).toEqual([42])
    favorites.keyword.value = ' 图书馆 '
    favorites.filter.value = 'inactive'
    expect(favorites.visibleProducts.value.map((p) => p.id)).toEqual([43, 44, 45])
    expect(favorites.products.value.find((p) => p.id === 45)?.status).toBe('off-shelf')
    expect(favorites.total.value).toBe(4)
    favorites.filter.value = 'on-sale'
    expect(favorites.visibleProducts.value.map((p) => p.id)).toEqual([42])
    favorites.keyword.value = '不存在'
    expect(favorites.visibleProducts.value).toHaveLength(0)
    favorites.resetFilters()
    expect(favorites.visibleProducts.value).toHaveLength(4)
  })

  it('接口失败显示统一错误，重试后可以恢复，真实空列表不填充示例', async () => {
    signIn()
    vi.mocked(favoriteApi.list).mockRejectedValueOnce(new ApiError('网络连接失败', 'NETWORK_ERROR'))
    start()
    expect(favorites.loading.value).toBe(true)
    await flushPromises()
    expect(favorites.failure.value).toBe('网络连接失败')
    expect(favorites.products.value).toHaveLength(0)
    vi.mocked(favoriteApi.list).mockResolvedValueOnce([])
    await favorites.load()
    expect(favorites.failure.value).toBe('')
    expect(favorites.loading.value).toBe(false)
    expect(favorites.products.value).toHaveLength(0)
    expect(favorites.isDemo.value).toBe(false)
  })

  it('取消收藏失败保留卡片，成功后更新数量', async () => {
    signIn()
    start()
    await flushPromises()
    vi.mocked(favoriteApi.remove).mockRejectedValueOnce(
      new ApiError('暂时无法取消收藏', 'NETWORK_ERROR'),
    )
    await favorites.remove(favorites.products.value[0]!)
    expect(favorites.total.value).toBe(1)
    expect(favorites.actionError.value).toBe('暂时无法取消收藏')
    await favorites.remove(favorites.products.value[0]!)
    expect(favoriteApi.remove).toHaveBeenLastCalledWith(42)
    expect(favorites.total.value).toBe(0)
    expect(favorites.actionError.value).toBe('')
    expect(favorites.feedback.value).toContain('已取消收藏')
  })

  it('同一商品请求中阻止重复取消', async () => {
    signIn()
    start()
    await flushPromises()
    let finish!: () => void
    vi.mocked(favoriteApi.remove).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    const product = favorites.products.value[0]!
    const pending = favorites.remove(product)
    await favorites.remove(product)
    expect(favoriteApi.remove).toHaveBeenCalledTimes(1)
    expect(favorites.removingIds.value).toEqual([42])
    expect(favorites.total.value).toBe(1)
    finish()
    await pending
    expect(favorites.removingIds.value).toEqual([])
    expect(favorites.total.value).toBe(0)
  })

  it('切换账号时清除旧数据并忽略迟到响应', async () => {
    signIn()
    let finish!: (items: ItemDetailDto[]) => void
    vi.mocked(favoriteApi.list).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    start()
    signIn('second-session', 2)
    await flushPromises()
    expect(favorites.products.value.map((p) => p.id)).toEqual([42])
    finish([{ ...dto, id: 99 }])
    await flushPromises()
    expect(favorites.products.value.map((p) => p.id)).toEqual([42])
    auth.clearSession()
    await nextTick()
    expect(favorites.isDemo.value).toBe(true)
    expect(favorites.products.value.some((p) => p.id === 42)).toBe(false)
  })

  it('切换账号后旧的取消请求不能移除新账号的同名收藏', async () => {
    signIn()
    start()
    await flushPromises()
    let finish!: () => void
    vi.mocked(favoriteApi.remove).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    const pending = favorites.remove(favorites.products.value[0]!)
    signIn('second-session', 2)
    await flushPromises()
    finish()
    await pending
    expect(favorites.products.value.map((p) => p.id)).toEqual([42])
    expect(favorites.feedback.value).toBe('')
  })
})
