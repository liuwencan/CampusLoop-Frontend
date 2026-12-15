export interface ItemCategoryDto {
  id: number
  name: string
  sortOrder: number
  enabled: boolean
}

export interface ItemQueryDto {
  sellerId?: number
  status?: 'ON_SALE' | 'SOLD'
  keyword?: string
  categoryId?: number
  minPrice?: number
  maxPrice?: number
  conditionLevel?: string
  sortBy: 'newest' | 'priceAsc' | 'priceDesc'
  pageNo: number
  pageSize: number
}

export type ItemStatus = 'PENDING_REVIEW' | 'ON_SALE' | 'REJECTED' | 'OFF_SHELF' | 'SOLD'

/** 本人商品查询不分页，省略 status 表示全部状态。 */
export interface MyItemQueryDto {
  status?: ItemStatus
  keyword?: string
}

export interface ItemListDto {
  id: number
  sellerId: number
  sellerNickname?: string | null
  sellerAvatarUrl?: string | null
  categoryId: number
  title: string
  description?: string | null
  price: number
  conditionLevel: string
  meetupLocation: string | null
  status: ItemStatus
  /** 后端返回的商品主图完整 URL。 */
  mainImageUrl?: string | null
  viewCount?: number | null
  favoriteCount?: number | null
}

export interface CreateItemDto {
  categoryId: number
  title: string
  description: string
  price: number
  conditionLevel: string
  meetupLocation?: string | null
  imageUrls: string[]
}

export interface UpdateItemDto {
  categoryId: number
  title: string
  description: string
  price: number
  conditionLevel: string
  meetupLocation?: string | null
  imageUrls: string[]
}

export interface ItemDetailDto extends CreateItemDto {
  id: number
  sellerId: number
  sellerNickname?: string | null
  sellerAvatarUrl?: string | null
  tradeMethod: 'MEETUP'
  status: ItemStatus
  mainImageUrl?: string | null
  createdAt?: string | null
  viewCount?: number | null
  favoriteCount?: number | null
}

export interface ImageUploadDto {
  urls: string[]
}

/** 本人商品包含全部状态及审核反馈。 */
export interface MyItemDto extends ItemDetailDto {
  rejectionReason?: string | null
}
