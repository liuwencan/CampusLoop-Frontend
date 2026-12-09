import type { ItemDetailDto } from '@/api/item/item.dto'

/** 当前后端按最近浏览倒序返回商品详情，不包含 lastViewedAt 或历史记录 ID。 */
export type BrowseHistoryDto = ItemDetailDto
