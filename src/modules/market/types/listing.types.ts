export type ListingStatus = 'on-sale' | 'pending' | 'rejected' | 'off-shelf' | 'sold'
export type ListingFilter = 'all' | ListingStatus

/** 商品公开列表提供的卖家展示资料。 */
export interface ListingSeller {
  id: number
  displayName: string
  avatarUrl: string
}

export interface MyListing {
  id: number
  title: string
  description?: string
  price: number
  condition: string
  location: string
  image: string
  status: ListingStatus
  rejectionReason?: string
  views?: number
  favorites?: number
}
