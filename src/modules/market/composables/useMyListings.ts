import { computed, onScopeDispose, ref, watch } from 'vue'
import { itemApi } from '@/api/item/item.api'
import type { MyItemQueryDto } from '@/api/item/item.dto'
import { useAuthStore } from '@/modules/auth'
import { normalizeError } from '@/services/http/error'
import { DEMO_LISTINGS } from '@/modules/market/data/demo-listings'
import { toMyListing } from '@/modules/market/model/listing.mapper'
import {
  LISTING_API_STATUSES,
  LISTING_KEYWORD_LIMIT,
  LISTING_SEARCH_DELAY,
} from '@/modules/market/constants/listings'
import type { ListingFilter, MyListing } from '@/modules/market/types/listing.types'

export function useMyListings() {
  const auth = useAuthStore()
  const keyword = ref('')
  const filter = ref<ListingFilter>('all')
  const items = ref<MyListing[]>([])
  const loading = ref(false)
  const failure = ref('')
  const actionError = ref('')
  const feedback = ref('')
  const busyIds = ref<number[]>([])
  const isDemo = computed(() => !auth.isAuthenticated)
  let revision = 0
  let controller: AbortController | undefined
  let searchTimer: ReturnType<typeof setTimeout> | undefined
  const normalizedKeyword = computed(() => keyword.value.trim())
  const hasFilters = computed(() => filter.value !== 'all' || !!normalizedKeyword.value)

  function matchesFilter(item: MyListing, value: ListingFilter): boolean {
    return value === 'all' || item.status === value
  }
  const counts = computed(
    () =>
      Object.fromEntries(
        (['all', 'on-sale', 'pending', 'rejected', 'off-shelf', 'sold'] as const).map((value) => [
          value,
          items.value.filter((item) => matchesFilter(item, value)).length,
        ]),
      ) as Record<ListingFilter, number>,
  )
  const visibleItems = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    return items.value.filter(
      (item) =>
        matchesFilter(item, filter.value) &&
        (!isDemo.value ||
          !query ||
          `${item.title} ${item.location}`.toLocaleLowerCase().includes(query)),
    )
  })

  async function load(): Promise<void> {
    clearTimeout(searchTimer)
    const current = ++revision
    controller?.abort()
    controller = new AbortController()
    failure.value = ''
    actionError.value = ''
    feedback.value = ''
    busyIds.value = []
    items.value = []
    loading.value = false
    if (isDemo.value) {
      items.value = DEMO_LISTINGS.map((item) => ({ ...item }))
      return
    }
    if (normalizedKeyword.value.length > LISTING_KEYWORD_LIMIT) {
      failure.value = `搜索关键词不能超过 ${LISTING_KEYWORD_LIMIT} 个字符。`
      return
    }
    const params: MyItemQueryDto = {
      ...(filter.value === 'all' ? {} : { status: LISTING_API_STATUSES[filter.value] }),
      ...(normalizedKeyword.value ? { keyword: normalizedKeyword.value } : {}),
    }
    loading.value = true
    try {
      const result = await itemApi.mine(params, controller.signal)
      if (current === revision) items.value = result.map(toMyListing)
    } catch (error) {
      if (current === revision) {
        failure.value = normalizeError(error).message
      }
    } finally {
      if (current === revision) loading.value = false
    }
  }

  async function toggleShelf(id: number): Promise<void> {
    const item = items.value.find((entry) => entry.id === id)
    if (
      !item ||
      loading.value ||
      busyIds.value.includes(id) ||
      !['on-sale', 'off-shelf'].includes(item.status)
    )
      return
    const current = revision
    const takeOff = item.status === 'on-sale'
    busyIds.value = [...busyIds.value, id]
    actionError.value = ''
    feedback.value = ''
    try {
      let next: MyListing
      if (isDemo.value) {
        next = { ...item, status: takeOff ? 'off-shelf' : 'pending' }
      } else if (takeOff) {
        await itemApi.takeOff(id)
        next = { ...item, status: 'off-shelf' }
      } else {
        const dto = await itemApi.mineDetail(id)
        if (current !== revision) return
        const result = await itemApi.relist(id, {
          categoryId: dto.categoryId,
          title: dto.title,
          description: dto.description,
          price: dto.price,
          conditionLevel: dto.conditionLevel,
          meetupLocation: dto.meetupLocation,
          imageUrls: dto.imageUrls,
        })
        next = toMyListing(result)
      }
      if (current !== revision) return
      items.value = items.value.map((entry) => (entry.id === id ? next : entry))
      feedback.value = `${takeOff ? '商品已下架' : '已提交重新上架，等待审核'}${isDemo.value ? '（示例）' : ''}`
    } catch (error) {
      if (current === revision) actionError.value = normalizeError(error).message
    } finally {
      if (current === revision) busyIds.value = busyIds.value.filter((entry) => entry !== id)
    }
  }

  function resetFilters(): void {
    keyword.value = ''
    filter.value = 'all'
  }
  watch(
    () => [auth.token, auth.user?.id, auth.isAuthenticated, filter.value],
    () => void load(),
    { immediate: true, flush: 'sync' },
  )
  watch(
    normalizedKeyword,
    () => {
      clearTimeout(searchTimer)
      // 输入变化即作废旧结果，避免慢请求覆盖新的查询条件。
      revision++
      controller?.abort()
      if (isDemo.value) return
      items.value = []
      failure.value = ''
      loading.value = true
      searchTimer = setTimeout(() => void load(), LISTING_SEARCH_DELAY)
    },
    { flush: 'sync' },
  )
  onScopeDispose(() => {
    clearTimeout(searchTimer)
    revision++
    controller?.abort()
  })

  return {
    keyword,
    filter,
    items,
    counts,
    visibleItems,
    loading,
    failure,
    actionError,
    feedback,
    busyIds,
    isDemo,
    hasFilters,
    load,
    toggleShelf,
    resetFilters,
  }
}
