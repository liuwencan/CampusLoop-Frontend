import type { FavoriteFilter, FavoriteStatus } from '../types/favorite.types'

export const FAVORITE_FILTERS: ReadonlyArray<{ value: FavoriteFilter; label: string }> = [
  { value: 'all', label: '全部收藏' },
  { value: 'on-sale', label: '仅看在售' },
  { value: 'inactive', label: '已售出 / 下架' },
]

export const FAVORITE_STATUS_LABELS: Record<FavoriteStatus, string> = {
  'on-sale': '在售',
  sold: '已售出',
  'off-shelf': '已下架',
}

export const PREVIEW_FAVORITE_IDS = [1, 2, 3, 6]
