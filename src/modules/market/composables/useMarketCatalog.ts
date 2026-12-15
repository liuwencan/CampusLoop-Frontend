import { computed, getCurrentScope, onScopeDispose, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { itemApi } from '@/api/item/item.api'
import { favoriteApi } from '@/api/favorite/favorite.api'
import type { ItemCategoryDto, ItemListDto } from '@/api/item/item.dto'
import { normalizeError } from '@/services/http/error'
import { useAuthStore } from '@/modules/auth'
import { useRouter } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useDemoBrowsingStore } from '@/modules/market/stores/demo-browsing.store'
import { conditionLabel, MARKET_PAGE_SIZE } from '@/modules/market/constants/market'
import { itemImageUrl, mainItemImageUrl } from '@/shared/utils/item-image'
import type {
  MarketProduct,
  MarketView,
  ProductCategory,
  ProductCondition,
  ProductSort,
} from '@/modules/market/types/market.types'

interface MarketCatalogOptions {
  live?: boolean
}

function toMarketProduct(dto: ItemListDto, categories: readonly ItemCategoryDto[]): MarketProduct {
  return {
    id: dto.id,
    sellerId: dto.sellerId,
    sellerName: dto.sellerNickname?.trim() || '卖家',
    sellerAvatarUrl: itemImageUrl(dto.sellerAvatarUrl?.trim() || '') || null,
    title: dto.title,
    category: 'living',
    categoryId: dto.categoryId,
    categoryLabel: categories.find((category) => category.id === dto.categoryId)?.name || '其他',
    condition: conditionLabel(dto.conditionLevel),
    price: Number(dto.price),
    location: dto.meetupLocation || '校内面交地点待约定',
    image: mainItemImageUrl(dto.mainImageUrl),
    viewCount: dto.viewCount ?? undefined,
    favoriteCount: dto.favoriteCount ?? undefined,
    description: dto.description?.trim() ?? '',
  }
}

export function useMarketCatalog(
  products: readonly MarketProduct[],
  options: MarketCatalogOptions = {},
) {
  const auth = options.live ? useAuthStore() : null
  const router = options.live ? useRouter() : null
  const keyword = ref('')
  const submittedKeyword = ref('')
  const category = ref<ProductCategory | number | 'all'>('all')
  const condition = ref<ProductCondition | 'all'>('all')
  const minPrice = ref<number>()
  const maxPrice = ref<number>()
  const sort = ref<ProductSort>('price-asc')
  const view = ref<MarketView>('market')
  const page = ref(1)
  const browsing = useDemoBrowsingStore()
  const { favoriteIds, historyIds } = storeToRefs(browsing)
  const selectedProduct = ref<MarketProduct | null>(null)
  const liveProducts = ref<MarketProduct[]>([])
  const pendingFavorites = new Set<number>()
  const categories = ref<ItemCategoryDto[]>([])
  const loading = ref(false)
  const failure = ref('')
  const totalCount = ref(0)
  const remoteTotalPages = ref(0)
  const loadedPage = ref(0)
  let controller: AbortController | undefined
  let requestRevision = 0
  let favoriteRevision = 0
  const invalidPriceRange = computed(
    () => minPrice.value != null && maxPrice.value != null && minPrice.value > maxPrice.value,
  )
  const localFilteredProducts = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    const result = products.filter(
      (product) =>
        !invalidPriceRange.value &&
        (view.value !== 'favorites' || favoriteIds.value.includes(product.id)) &&
        (view.value !== 'history' || historyIds.value.includes(product.id)) &&
        (category.value === 'all' || product.category === category.value) &&
        (condition.value === 'all' || product.condition === condition.value) &&
        (minPrice.value == null || product.price >= minPrice.value) &&
        (maxPrice.value == null || product.price <= maxPrice.value) &&
        (!query || `${product.title} ${product.location}`.toLocaleLowerCase().includes(query)),
    )
    if (sort.value === 'price-asc') return result.sort((a, b) => a.price - b.price)
    if (sort.value === 'price-desc') return result.sort((a, b) => b.price - a.price)
    if (view.value === 'history')
      return result.sort((a, b) => historyIds.value.indexOf(a.id) - historyIds.value.indexOf(b.id))
    return result
  })
  const filteredProducts = computed(() =>
    options.live ? liveProducts.value : localFilteredProducts.value,
  )
  const totalPages = computed(() =>
    options.live
      ? Math.max(1, Math.ceil(totalCount.value / MARKET_PAGE_SIZE))
      : Math.max(1, Math.ceil(filteredProducts.value.length / MARKET_PAGE_SIZE)),
  )
  const visibleProducts = computed(() =>
    options.live
      ? filteredProducts.value
      : filteredProducts.value.slice(
          (page.value - 1) * MARKET_PAGE_SIZE,
          page.value * MARKET_PAGE_SIZE,
        ),
  )
  const hasMore = computed(
    () => options.live && view.value === 'market' && loadedPage.value < remoteTotalPages.value,
  )

  async function loadFavorites(): Promise<void> {
    const revision = ++favoriteRevision
    if (!auth?.isAuthenticated) {
      favoriteIds.value = []
      return
    }
    try {
      const saved = await favoriteApi.list()
      if (revision === favoriteRevision) favoriteIds.value = saved.map((item) => item.id)
    } catch {
      if (revision === favoriteRevision) favoriteIds.value = []
    }
  }

  async function loadLive(): Promise<void> {
    if (!options.live || view.value !== 'market') return
    const requestPage = page.value
    const revision = ++requestRevision
    controller?.abort()
    controller = new AbortController()
    loading.value = true
    failure.value = ''
    if (requestPage === 1) {
      liveProducts.value = []
      totalCount.value = 0
      remoteTotalPages.value = 0
      loadedPage.value = 0
    }
    try {
      if (!categories.value.length) categories.value = await itemApi.categories()
      const categoryId = typeof category.value === 'number' ? category.value : undefined
      const sortBy =
        sort.value === 'price-asc'
          ? 'priceAsc'
          : sort.value === 'price-desc'
            ? 'priceDesc'
            : 'newest'
      const result = await itemApi.list(
        {
          keyword: submittedKeyword.value || undefined,
          categoryId,
          minPrice: minPrice.value,
          maxPrice: maxPrice.value,
          conditionLevel: condition.value === 'all' ? undefined : condition.value,
          sortBy,
          pageNo: requestPage,
          pageSize: MARKET_PAGE_SIZE,
        },
        controller.signal,
      )
      if (revision !== requestRevision) return
      const nextProducts = result.data.map((item) => toMarketProduct(item, categories.value))
      liveProducts.value =
        requestPage === 1
          ? nextProducts
          : [
              ...liveProducts.value,
              ...nextProducts.filter(
                (product) => !liveProducts.value.some((loaded) => loaded.id === product.id),
              ),
            ]
      totalCount.value = result.totalCount
      remoteTotalPages.value = result.totalPage
      loadedPage.value = requestPage
    } catch (error) {
      if (revision === requestRevision && !controller.signal.aborted) {
        failure.value = normalizeError(error).message
        if (requestPage === 1) {
          liveProducts.value = []
          totalCount.value = 0
          remoteTotalPages.value = 0
        }
      }
    } finally {
      if (revision === requestRevision) loading.value = false
    }
  }

  watch(
    [category, condition, minPrice, maxPrice, sort, view],
    () => {
      page.value = 1
    },
    { flush: 'sync' },
  )
  watch(
    [submittedKeyword, category, condition, minPrice, maxPrice, sort, page, view],
    () => void loadLive(),
    { immediate: true },
  )
  if (auth)
    watch(
      () => [auth.token, auth.user?.id],
      () => void loadFavorites(),
      { immediate: true },
    )
  watch(
    totalPages,
    (total) => {
      page.value = Math.min(page.value, total)
    },
    { flush: 'sync' },
  )

  function resetFilters(): void {
    keyword.value = ''
    submittedKeyword.value = ''
    category.value = 'all'
    condition.value = 'all'
    minPrice.value = undefined
    maxPrice.value = undefined
    sort.value = 'price-asc'
    page.value = 1
  }
  function submitSearch(): void {
    submittedKeyword.value = keyword.value.trim()
    page.value = 1
  }
  function loadNextPage(): void {
    if (!options.live || loading.value || failure.value || !hasMore.value) return
    if (page.value > loadedPage.value) return
    page.value += 1
  }
  function switchView(next: MarketView): void {
    view.value = next
    resetFilters()
  }
  async function toggleFavorite(id: number): Promise<void> {
    if (!options.live) {
      browsing.toggleFavorite(id)
      return
    }
    if (!auth?.isAuthenticated) {
      await router?.push({ name: ROUTE_NAMES.login, query: { redirect: '/market' } })
      return
    }
    if (loading.value || pendingFavorites.has(id)) return
    const product = liveProducts.value.find((item) => item.id === id)
    if (!product) return
    pendingFavorites.add(id)
    const wasFavorite = favoriteIds.value.includes(id)
    const revision = favoriteRevision
    try {
      await (wasFavorite ? favoriteApi.remove(id) : favoriteApi.add(id))
      if (revision !== favoriteRevision) return
      favoriteIds.value = wasFavorite
        ? favoriteIds.value.filter((value) => value !== id)
        : [...favoriteIds.value, id]
      if (product.favoriteCount != null) {
        product.favoriteCount = Math.max(0, product.favoriteCount + (wasFavorite ? -1 : 1))
      }
    } catch (error) {
      if (revision === favoriteRevision) failure.value = normalizeError(error).message
    } finally {
      pendingFavorites.delete(id)
    }
  }
  function previewProduct(product: MarketProduct): void {
    selectedProduct.value = product
    if (!options.live) browsing.recordVisit(product.id)
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      controller?.abort()
      requestRevision++
      favoriteRevision++
    })
  }

  return {
    keyword,
    submittedKeyword,
    category,
    condition,
    minPrice,
    maxPrice,
    sort,
    view,
    page,
    favoriteIds,
    selectedProduct,
    filteredProducts,
    visibleProducts,
    totalPages,
    totalCount,
    hasMore,
    invalidPriceRange,
    loading,
    failure,
    categories,
    resetFilters,
    submitSearch,
    switchView,
    toggleFavorite,
    previewProduct,
    loadLive,
    loadNextPage,
  }
}
