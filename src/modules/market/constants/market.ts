import type {
  ProductCategory,
  ProductCondition,
  ProductSort,
} from '@/modules/market/types/market.types'

export const MARKET_CATEGORIES: { value: ProductCategory | 'all'; label: string }[] = [
  { value: 'all', label: '全部分类' },
  { value: 'digital', label: '数码电子' },
  { value: 'books', label: '教材书籍' },
  { value: 'living', label: '生活好物' },
  { value: 'mobility', label: '运动出行' },
  { value: 'camera', label: '摄影影音' },
]
export const CONDITION_LABELS: Record<string, string> = {
  NEW: '全新',
  LIKE_NEW: '九九新',
  VERY_GOOD: '九五新',
  GOOD: '九成新',
}
export function conditionLabel(value: string): string {
  return CONDITION_LABELS[value] || value
}
export const CONDITION_TAG_COLORS: Record<string, string> = {
  全新: 'green',
  九九新: 'cyan',
  九五新: 'blue',
  九成新: 'orange',
}
export const CONDITION_OPTIONS: { value: ProductCondition | 'all'; label: string }[] = [
  { value: 'all', label: '全部成色' },
  ...Object.entries(CONDITION_LABELS).map(([value, label]) => ({ value, label })),
  ...(['全新', '九九新', '九五新', '九成新'] as const).map((value) => ({ value, label: value })),
]
export const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: '最新发布' },
  { value: 'price-asc', label: '价格从低到高' },
  { value: 'price-desc', label: '价格从高到低' },
]
export const PRICE_SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'price-asc', label: '价格从低到高' },
  { value: 'price-desc', label: '价格从高到低' },
]
export const MARKET_PAGE_SIZE = 8
export const MARKET_VIEW_LABELS = {
  market: '校园闲置市场',
  favorites: '我的收藏',
  history: '浏览历史',
}
