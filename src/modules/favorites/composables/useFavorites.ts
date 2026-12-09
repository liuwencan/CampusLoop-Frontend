import { computed, onScopeDispose, ref, watch } from 'vue'
import { favoriteApi } from '@/api/favorite/favorite.api'
import { useAuthStore } from '@/modules/auth'
import { DEMO_PRODUCTS, useDemoBrowsingStore } from '@/modules/market'
import { normalizeError } from '@/services/http/error'
import { PREVIEW_FAVORITE_IDS } from '../constants/favorites'
import { toFavoriteProduct } from '../model/favorite.mapper'
import type { FavoriteFilter, FavoriteProduct } from '../types/favorite.types'

export function useFavorites() {
  const auth = useAuthStore()
  const browsing = useDemoBrowsingStore()
  const keyword = ref('')
  const filter = ref<FavoriteFilter>('all')
  const accountFavorites = ref<FavoriteProduct[]>([])
  const loading = ref(false)
  const failure = ref('')
  const actionError = ref('')
  const feedback = ref('')
  const removingIds = ref<number[]>([])
  const isDemo = computed(() => !auth.isAuthenticated)
  let revision = 0

  const products = computed<FavoriteProduct[]>(() =>
    isDemo.value
      ? DEMO_PRODUCTS.filter((product) => browsing.favoriteIds.includes(product.id)).map(
          (product) => ({
            ...product,
            // 预览同时展示已售出卡片，帮助说明筛选及不可购买状态。
            status: product.id === 6 ? 'sold' : 'on-sale',
            demo: true,
          }),
        )
      : accountFavorites.value,
  )
  const total = computed(() => products.value.length)
  const visibleProducts = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    return products.value.filter(
      (product) =>
        (filter.value === 'all' ||
          (filter.value === 'on-sale'
            ? product.status === 'on-sale'
            : product.status !== 'on-sale')) &&
        (!query || `${product.title} ${product.location}`.toLocaleLowerCase().includes(query)),
    )
  })

  async function load(): Promise<void> {
    const current = ++revision
    failure.value = ''
    actionError.value = ''
    feedback.value = ''
    accountFavorites.value = []
    removingIds.value = []
    loading.value = false
    if (isDemo.value) {
      browsing.initializeFavoritePreview(PREVIEW_FAVORITE_IDS)
      return
    }
    loading.value = true
    try {
      const items = await favoriteApi.list()
      if (current === revision) accountFavorites.value = items.map(toFavoriteProduct)
    } catch (error) {
      if (current === revision) failure.value = normalizeError(error).message
    } finally {
      if (current === revision) loading.value = false
    }
  }

  async function remove(product: FavoriteProduct): Promise<void> {
    if (loading.value || removingIds.value.includes(product.id)) return
    if (!products.value.some((item) => item.id === product.id && item.demo === product.demo)) return
    const current = revision
    actionError.value = ''
    feedback.value = ''
    if (isDemo.value) {
      browsing.toggleFavorite(product.id)
      feedback.value = `已取消收藏「${product.title}」（示例）`
      return
    }
    removingIds.value = [...removingIds.value, product.id]
    try {
      await favoriteApi.remove(product.id)
      if (current !== revision) return
      accountFavorites.value = accountFavorites.value.filter((item) => item.id !== product.id)
      feedback.value = `已取消收藏「${product.title}」`
    } catch (error) {
      if (current === revision) actionError.value = normalizeError(error).message
    } finally {
      if (current === revision)
        removingIds.value = removingIds.value.filter((id) => id !== product.id)
    }
  }

  function resetFilters(): void {
    keyword.value = ''
    filter.value = 'all'
  }

  watch(
    () => [auth.token, auth.user?.id, auth.isAuthenticated],
    () => void load(),
    {
      immediate: true,
      flush: 'sync',
    },
  )
  onScopeDispose(() => revision++)

  return {
    keyword,
    filter,
    products,
    total,
    visibleProducts,
    loading,
    failure,
    actionError,
    feedback,
    removingIds,
    isDemo,
    load,
    remove,
    resetFilters,
  }
}
