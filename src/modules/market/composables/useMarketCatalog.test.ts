import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { itemApi } from '@/api/item/item.api'
import { favoriteApi } from '@/api/favorite/favorite.api'
import { useAuthStore } from '@/modules/auth'
import type { ItemListDto } from '@/api/item/item.dto'
import { useMarketCatalog } from './useMarketCatalog'
import { CONDITION_OPTIONS } from '@/modules/market/constants/market'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'

describe('市场商品浏览', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.restoreAllMocks())

  async function mountCatalog() {
    const sellerAvatarUrl = 'http://119.29.203.49:9011/campusloop/avatar/seller.jpg'
    const item: ItemListDto = {
      id: 85,
      sellerId: 12,
      sellerNickname: ' Blackl211 ',
      sellerAvatarUrl,
      categoryId: 3,
      title: '手机支架',
      price: 7.99,
      conditionLevel: '全新',
      meetupLocation: '食堂一层',
      status: 'ON_SALE',
    }
    const legacyItem = { ...item }
    delete legacyItem.sellerNickname
    delete legacyItem.sellerAvatarUrl
    vi.spyOn(itemApi, 'categories').mockResolvedValue([])
    vi.spyOn(itemApi, 'list').mockResolvedValue({
      success: true,
      message: '',
      errorCode: null,
      data: [
        { ...item, description: ' 全新手机支架，买来未拆封使用 ', viewCount: 44, favoriteCount: 1 },
        { ...item, id: 86, description: null, sellerNickname: null, sellerAvatarUrl: null },
        { ...legacyItem, id: 87 },
        { ...item, id: 88, sellerNickname: '  ', sellerAvatarUrl: '  ' },
      ],
      pageNo: 1,
      pageSize: 8,
      totalCount: 4,
      totalPage: 1,
    })
    let catalog!: ReturnType<typeof useMarketCatalog>
    const wrapper = mount(
      defineComponent({
        setup() {
          catalog = useMarketCatalog([], { live: true })
          return () => null
        },
      }),
      {
        global: {
          plugins: [
            createPinia(),
            createRouter({
              history: createMemoryHistory(),
              routes: [{ path: '/', component: { render: () => null } }],
            }),
          ],
        },
      },
    )
    await flushPromises()
    return { wrapper, catalog, sellerAvatarUrl }
  }

  it('映射描述、商品统计和卖家信息，兼容空值和缺失字段', async () => {
    const { wrapper, catalog, sellerAvatarUrl } = await mountCatalog()
    expect(catalog.failure.value).toBe('')
    expect(catalog.visibleProducts.value[0]).toMatchObject({
      id: 85,
      sellerId: 12,
      sellerName: 'Blackl211',
      description: '全新手机支架，买来未拆封使用',
      sellerAvatarUrl,
      viewCount: 44,
      favoriteCount: 1,
    })
    expect(catalog.visibleProducts.value.slice(1)).toHaveLength(3)
    for (const product of catalog.visibleProducts.value.slice(1)) {
      expect(product).toMatchObject({
        description: '',
        sellerId: 12,
        sellerName: '卖家',
        sellerAvatarUrl: null,
      })
    }
    wrapper.unmount()
  })

  it('收藏和取消成功后仅更新对应商品的数量，重复点击和失败不多计', async () => {
    const { wrapper, catalog } = await mountCatalog()
    vi.spyOn(favoriteApi, 'list').mockResolvedValue([])
    const add = vi.spyOn(favoriteApi, 'add').mockResolvedValue(undefined)
    vi.spyOn(favoriteApi, 'remove').mockResolvedValue(undefined)
    const auth = useAuthStore()
    auth.token = 'test-session'
    auth.user = {
      id: 1,
      username: 'student',
      displayName: '同学',
      role: 'USER',
      accountStatus: 'ACTIVE',
      campusVerification: 'VERIFIED',
      realVerification: 'VERIFIED',
    }
    await flushPromises()
    const [product, other] = catalog.visibleProducts.value
    await Promise.all([catalog.toggleFavorite(85), catalog.toggleFavorite(85)])
    expect(add).toHaveBeenCalledTimes(1)
    expect(product?.favoriteCount).toBe(2)
    expect(other?.favoriteCount).toBeUndefined()
    await catalog.toggleFavorite(85)
    expect(product?.favoriteCount).toBe(1)
    add.mockRejectedValueOnce(new Error('收藏失败'))
    await catalog.toggleFavorite(85)
    expect(product?.favoriteCount).toBe(1)
    expect(catalog.favoriteIds.value).toEqual([])
    wrapper.unmount()
  })

  it('每种成色只显示一次，筛选使用中文值，重置后清除成色限制', async () => {
    expect(CONDITION_OPTIONS.map(({ label }) => label)).toEqual([
      '全部成色',
      '全新',
      '九九新',
      '九五新',
      '九成新',
    ])
    const { wrapper, catalog } = await mountCatalog()
    for (const { value, label } of CONDITION_OPTIONS.slice(1)) {
      catalog.condition.value = value
      await flushPromises()
      expect(vi.mocked(itemApi.list).mock.lastCall?.[0]).toMatchObject({ conditionLevel: label })
    }
    catalog.resetFilters()
    await flushPromises()
    expect(vi.mocked(itemApi.list).mock.lastCall?.[0].conditionLevel).toBeUndefined()
    wrapper.unmount()
  })

  it('搜索标题和面交地点，并组合分类、成色与价格区间', () => {
    const catalog = useMarketCatalog(DEMO_PRODUCTS)
    catalog.keyword.value = ' 紫金港 '
    catalog.category.value = 'digital'
    catalog.condition.value = '九九新'
    catalog.minPrice.value = 100
    catalog.maxPrice.value = 400
    expect(catalog.filteredProducts.value.map((product) => product.id)).toEqual([1])
    catalog.maxPrice.value = 300
    expect(catalog.visibleProducts.value).toHaveLength(0)
    catalog.resetFilters()
    expect(catalog.visibleProducts.value).toHaveLength(8)
  })

  it('价格排序、零元上限和无效区间不会被误判', () => {
    const catalog = useMarketCatalog(DEMO_PRODUCTS)
    catalog.sort.value = 'price-asc'
    expect(catalog.visibleProducts.value[0]?.price).toBe(42)
    catalog.sort.value = 'price-desc'
    expect(catalog.visibleProducts.value[0]?.price).toBe(3280)
    catalog.maxPrice.value = 0
    expect(catalog.visibleProducts.value).toHaveLength(0)
    catalog.minPrice.value = 100
    expect(catalog.invalidPriceRange.value).toBe(true)
  })

  it('切换收藏与历史时清空旧筛选，历史去重并按最近浏览排列', async () => {
    const catalog = useMarketCatalog(DEMO_PRODUCTS)
    await catalog.toggleFavorite(1)
    catalog.keyword.value = '不存在的商品'
    catalog.switchView('favorites')
    expect(catalog.visibleProducts.value.map((product) => product.id)).toEqual([1])
    await catalog.toggleFavorite(1)
    expect(catalog.visibleProducts.value).toHaveLength(0)
    const first = DEMO_PRODUCTS[0]!
    const second = DEMO_PRODUCTS[1]!
    catalog.previewProduct(first)
    catalog.previewProduct(second)
    catalog.previewProduct(first)
    catalog.switchView('history')
    expect(catalog.visibleProducts.value.map((product) => product.id)).toEqual([1, 2])
  })

  it('按真实商品数分页，筛选后回到第一页', () => {
    const products = Array.from({ length: 17 }, (_, index) => ({
      ...DEMO_PRODUCTS[0]!,
      id: index + 1,
    }))
    const catalog = useMarketCatalog(products)
    expect(catalog.totalPages.value).toBe(3)
    catalog.page.value = 3
    expect(catalog.visibleProducts.value).toHaveLength(1)
    catalog.category.value = 'books'
    expect(catalog.page.value).toBe(1)
    expect(catalog.visibleProducts.value).toHaveLength(0)
  })
})
