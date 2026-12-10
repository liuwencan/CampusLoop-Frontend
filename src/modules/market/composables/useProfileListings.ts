import { computed, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { itemApi } from '@/api/item/item.api'
import { ApiError, normalizeError } from '@/services/http/error'
import { itemImageUrl, mainItemImageUrl } from '@/shared/utils/item-image'
import type { ListingSeller, MyListing } from '@/modules/market/types/listing.types'

type ProfileListingStatus = 'ON_SALE' | 'SOLD'
const PROFILE_PAGE_SIZE = 8

/** 主页只展示公开的在售、已售商品，不依赖本人发布管理接口。 */
export function useProfileListings(sellerId: MaybeRefOrGetter<number | undefined>) {
  const status = ref<ProfileListingStatus>('ON_SALE')
  const page = ref(1)
  const items = ref<MyListing[]>([])
  const seller = ref<ListingSeller | null>(null)
  const counts = ref<Record<ProfileListingStatus, number>>({ ON_SALE: 0, SOLD: 0 })
  const loading = ref(false)
  const failure = ref('')
  const total = computed(() => counts.value[status.value])
  let revision = 0
  let controller: AbortController | undefined

  async function load(): Promise<void> {
    const current = ++revision
    controller?.abort()
    const requestController = new AbortController()
    controller = requestController
    items.value = []
    seller.value = null
    counts.value = { ON_SALE: 0, SOLD: 0 }
    failure.value = ''
    loading.value = false
    const id = toValue(sellerId)
    if (!id || !Number.isSafeInteger(id) || id <= 0) return

    const selectedStatus = status.value
    const otherStatus = selectedStatus === 'ON_SALE' ? 'SOLD' : 'ON_SALE'
    loading.value = true
    try {
      const query = { sellerId: id, sortBy: 'newest' as const }
      const [selected, other] = await Promise.all([
        itemApi.list(
          { ...query, status: selectedStatus, pageNo: page.value, pageSize: PROFILE_PAGE_SIZE },
          requestController.signal,
        ),
        itemApi.list(
          { ...query, status: otherStatus, pageNo: 1, pageSize: 1 },
          requestController.signal,
        ),
      ])
      if (current !== revision) return
      // 旧版后端会忽略筛选并返回整个市场，不能将这些数据作为主页商品或统计。
      if (
        selected.data.some((dto) => dto.sellerId !== id || dto.status !== selectedStatus) ||
        other.data.some((dto) => dto.sellerId !== id || dto.status !== otherStatus)
      ) {
        throw new ApiError('商品列表与筛选条件不一致，请稍后重试。', 'INVALID_RESPONSE')
      }
      counts.value = {
        ...counts.value,
        [selectedStatus]: selected.totalCount,
        [otherStatus]: other.totalCount,
      }
      const sellerItem = selected.data[0] ?? other.data[0]
      if (sellerItem) {
        seller.value = {
          id,
          displayName: sellerItem.sellerNickname?.trim() || 'CampusLoop 用户',
          avatarUrl: itemImageUrl(sellerItem.sellerAvatarUrl?.trim() || ''),
        }
      }
      items.value = selected.data.map((dto) => ({
        id: dto.id,
        title: dto.title,
        description: dto.description ?? '',
        price: Number(dto.price),
        condition: dto.conditionLevel,
        location: dto.meetupLocation ?? '',
        image: mainItemImageUrl(dto.mainImageUrl),
        status: dto.status === 'SOLD' ? 'sold' : 'on-sale',
      }))
    } catch (error) {
      if (current === revision && !requestController.signal.aborted) {
        failure.value = normalizeError(error).message
      }
    } finally {
      if (current === revision) loading.value = false
    }
  }

  watch(
    [() => toValue(sellerId), status],
    () => {
      page.value = 1
    },
    { flush: 'sync' },
  )
  watch([() => toValue(sellerId), status, page], () => void load(), { immediate: true })
  onScopeDispose(() => {
    revision++
    controller?.abort()
  })

  return {
    status,
    page,
    pageSize: PROFILE_PAGE_SIZE,
    items,
    seller,
    counts,
    total,
    loading,
    failure,
    load,
  }
}
