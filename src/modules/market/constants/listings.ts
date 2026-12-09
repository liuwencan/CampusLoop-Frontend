import type { ListingFilter, ListingStatus } from '@/modules/market/types/listing.types'

export const LISTING_FILTERS: { value: ListingFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'on-sale', label: '在售中' },
  { value: 'pending', label: '审核中' },
  { value: 'rejected', label: '已驳回' },
  { value: 'inactive', label: '已下架 / 已售出' },
]

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  'on-sale': '在售中',
  pending: '审核中',
  rejected: '已驳回',
  'off-shelf': '已下架',
  sold: '已售出',
}
