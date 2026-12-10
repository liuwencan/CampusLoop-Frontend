import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { itemApi } from '@/api/item/item.api'
import type { ItemListDto, ItemQueryDto } from '@/api/item/item.dto'
import type { PageResult } from '@/services/http/client'
import { ApiError } from '@/services/http/error'
import { useProfileListings } from './useProfileListings'

vi.mock('@/api/item/item.api', () => ({ itemApi: { list: vi.fn() } }))

const sellerId = ref<number | undefined>(10001)
const dto: ItemListDto = {
  id: 42,
  sellerId: 10001,
  sellerNickname: '卖家同学',
  sellerAvatarUrl: 'https://example.com/seller.png',
  categoryId: 1,
  title: '校园键盘',
  price: 120,
  conditionLevel: '良好',
  meetupLocation: null,
  mainImageUrl: 'https://example.com/keyboard.png',
  status: 'ON_SALE',
}
function response(data: ItemListDto[] = [], totalCount = data.length): PageResult<ItemListDto> {
  return {
    success: true,
    message: null,
    errorCode: null,
    data,
    pageNo: 1,
    pageSize: 8,
    totalCount,
    totalPage: Math.ceil(totalCount / 8),
  }
}
let wrapper: VueWrapper | undefined
let listings: ReturnType<typeof useProfileListings>
function start(): void {
  wrapper = mount(
    defineComponent({
      setup() {
        listings = useProfileListings(sellerId)
        return () => null
      },
    }),
  )
}
beforeEach(() => {
  vi.resetAllMocks()
  sellerId.value = 10001
  vi.mocked(itemApi.list).mockImplementation(async (query) =>
    query.status === 'SOLD'
      ? response([{ ...dto, id: 43, status: 'SOLD' }], 5)
      : response([dto], 17),
  )
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('个人主页公开好物', () => {
  it('用主页用户 ID 查询两种公开状态，数量使用分页总数，主图使用列表字段', async () => {
    start()
    await flushPromises()
    expect(itemApi.list).toHaveBeenCalledWith(
      { sellerId: 10001, status: 'ON_SALE', sortBy: 'newest', pageNo: 1, pageSize: 8 },
      expect.any(AbortSignal),
    )
    expect(itemApi.list).toHaveBeenCalledWith(
      { sellerId: 10001, status: 'SOLD', sortBy: 'newest', pageNo: 1, pageSize: 1 },
      expect.any(AbortSignal),
    )
    expect(listings.counts.value).toEqual({ ON_SALE: 17, SOLD: 5 })
    expect(listings.seller.value).toEqual({
      id: 10001,
      displayName: '卖家同学',
      avatarUrl: 'https://example.com/seller.png',
    })
    expect(listings.total.value).toBe(17)
    expect(listings.items.value).toEqual([
      expect.objectContaining({
        id: 42,
        status: 'on-sale',
        location: '',
        image: 'https://example.com/keyboard.png',
      }),
    ])
  })

  it('分页在后端查询，切换已售出后重置页码并显示已售卡片', async () => {
    start()
    await flushPromises()
    listings.page.value = 2
    await flushPromises()
    expect(itemApi.list).toHaveBeenCalledWith(
      expect.objectContaining({ sellerId: 10001, status: 'ON_SALE', pageNo: 2, pageSize: 8 }),
      expect.any(AbortSignal),
    )
    listings.status.value = 'SOLD'
    await flushPromises()
    expect(listings.page.value).toBe(1)
    expect(listings.total.value).toBe(5)
    expect(listings.items.value[0]).toMatchObject({ id: 43, status: 'sold' })
    expect(itemApi.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'ON_SALE', pageNo: 1, pageSize: 1 }),
      expect.any(AbortSignal),
    )
  })

  it('无主页用户时不查询市场，不展示示例；空分页显示空列表', async () => {
    sellerId.value = undefined
    start()
    await flushPromises()
    expect(itemApi.list).not.toHaveBeenCalled()
    expect(listings.items.value).toEqual([])
    vi.mocked(itemApi.list).mockResolvedValue(response())
    sellerId.value = 10002
    await flushPromises()
    expect(listings.items.value).toEqual([])
    expect(listings.counts.value).toEqual({ ON_SALE: 0, SOLD: 0 })
    expect(listings.failure.value).toBe('')
    expect(listings.seller.value).toBeNull()
  })

  it('在售列表为空时仍从已售商品读取卖家资料', async () => {
    vi.mocked(itemApi.list).mockImplementation(async (query) =>
      query.status === 'SOLD' ? response([{ ...dto, status: 'SOLD' }]) : response(),
    )
    start()
    await flushPromises()
    expect(listings.items.value).toEqual([])
    expect(listings.seller.value?.displayName).toBe('卖家同学')
  })

  it('保留接口错误并可重试，缺少图片时使用空占位', async () => {
    vi.mocked(itemApi.list).mockRejectedValueOnce(new ApiError('网络暂时不可用', 'NETWORK_ERROR'))
    start()
    await flushPromises()
    expect(listings.failure.value).toBe('网络暂时不可用')
    expect(listings.items.value).toEqual([])
    vi.mocked(itemApi.list).mockImplementation(async (query) =>
      response([{ ...dto, mainImageUrl: null, status: query.status ?? 'ON_SALE' }]),
    )
    await listings.load()
    expect(listings.failure.value).toBe('')
    expect(listings.items.value[0]?.image).toBe('')
  })

  it('切换主页用户取消旧请求，迟到响应不得覆盖新用户商品', async () => {
    let resolveOld!: (value: PageResult<ItemListDto>) => void
    let oldSignal: AbortSignal | undefined
    vi.mocked(itemApi.list).mockImplementation((query: ItemQueryDto, signal?: AbortSignal) => {
      if (query.sellerId === 10001 && query.status === 'ON_SALE') {
        oldSignal = signal
        return new Promise((resolve) => {
          resolveOld = resolve
        })
      }
      return Promise.resolve(response())
    })
    start()
    sellerId.value = 10002
    await flushPromises()
    expect(oldSignal?.aborted).toBe(true)
    resolveOld(response([dto]))
    await flushPromises()
    expect(listings.items.value).toEqual([])
    expect(listings.counts.value).toEqual({ ON_SALE: 0, SOLD: 0 })
    expect(listings.loading.value).toBe(false)
    expect(listings.seller.value).toBeNull()
  })

  it.each([
    ['忽略已售筛选仍返回在售商品', { ...dto, status: 'ON_SALE' as const }],
    ['忽略卖家筛选返回其他用户商品', { ...dto, sellerId: 10002, status: 'SOLD' as const }],
    ['返回缺少状态字段的旧接口数据', { ...dto, status: undefined }],
  ])('%s时拒绝展示错误商品和统计，可重新加载恢复', async (_, invalidDto) => {
    start()
    await flushPromises()
    vi.mocked(itemApi.list).mockImplementation(async (query) =>
      query.status === 'SOLD' ? response([invalidDto as ItemListDto], 82) : response([dto], 82),
    )
    listings.status.value = 'SOLD'
    await flushPromises()
    expect(listings.failure.value).toContain('与筛选条件不一致')
    expect(listings.items.value).toEqual([])
    expect(listings.counts.value).toEqual({ ON_SALE: 0, SOLD: 0 })
    expect(listings.seller.value).toBeNull()
    vi.mocked(itemApi.list).mockImplementation(async (query) =>
      query.status === 'SOLD' ? response([{ ...dto, status: 'SOLD' }]) : response([dto]),
    )
    await listings.load()
    expect(listings.failure.value).toBe('')
    expect(listings.items.value[0]?.status).toBe('sold')
  })
})
