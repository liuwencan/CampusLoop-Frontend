import type { ListingFilter, ListingStatus } from '@/modules/market/types/listing.types'
import type { ItemStatus } from '@/api/item/item.dto'

export const LISTING_KEYWORD_LIMIT = 255
export const LISTING_SEARCH_DELAY = 300

export const LISTING_API_STATUSES: Record<ListingStatus, ItemStatus> = {
  'on-sale': 'ON_SALE',
  pending: 'PENDING_REVIEW',
  rejected: 'REJECTED',
  'off-shelf': 'OFF_SHELF',
  sold: 'SOLD',
}

export const LISTING_FILTERS: { value: ListingFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'on-sale', label: '在售中' },
  { value: 'pending', label: '审核中' },
  { value: 'rejected', label: '已驳回' },
  { value: 'off-shelf', label: '已下架' },
  { value: 'sold', label: '已售出' },
]

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  'on-sale': '在售中',
  pending: '审核中',
  rejected: '已驳回',
  'off-shelf': '已下架',
  sold: '已售出',
}
