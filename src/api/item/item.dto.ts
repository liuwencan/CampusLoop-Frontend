export interface ItemCategoryDto {
  id: number
  name: string
  sortOrder: number
  enabled: boolean
}

export interface ItemQueryDto {
  keyword?: string
  categoryId?: number
  minPrice?: number
  maxPrice?: number
  conditionLevel?: string
  sortBy: 'newest' | 'priceAsc' | 'priceDesc'
  pageNo: number
  pageSize: number
}

export interface ItemListDto {
  id: number
  sellerId: number
  categoryId: number
  title: string
  price: number
  conditionLevel: string
  meetupLocation: string
  auditStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  itemStatus: 'OFF_SHELF' | 'ON_SALE' | 'SOLD'
  /** 后端返回的商品主图完整 URL。 */
  mainImageUrl?: string | null
}

export interface CreateItemDto {
  categoryId: number
  title: string
  description: string
  price: number
  conditionLevel: string
  meetupLocation: string
  contactVisibility: 'PARTICIPANTS'
  imageUrls: string[]
}

export interface UpdateItemDto {
  categoryId: number
  title: string
  description: string
  price: number
  conditionLevel: string
  meetupLocation: string
  contactVisibility: 'PARTICIPANTS'
  imageUrls: string[]
}

export interface ItemDetailDto extends CreateItemDto {
  id: number
  sellerId: number
  tradeMethod: 'MEETUP'
  auditStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  itemStatus: 'OFF_SHELF' | 'ON_SALE' | 'SOLD'
  mainImageUrl?: string | null
}

export interface ImageUploadDto {
  urls: string[]
}

/** 本人发布列表的待对接契约，扩展详情中的可选展示信息。 */
export interface MyItemDto extends ItemDetailDto {
  rejectionReason?: string | null
  viewCount?: number
  favoriteCount?: number
}
