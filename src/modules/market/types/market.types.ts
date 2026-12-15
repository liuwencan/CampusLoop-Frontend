export type ProductCategory = 'digital' | 'books' | 'living' | 'mobility' | 'camera'
// 后端允许自定义成色文案（长度上限 30），前端不限制为示例中的几种值。
export type ProductCondition = string
export type MarketView = 'market' | 'favorites' | 'history'
export type ProductSort = 'newest' | 'price-asc' | 'price-desc'

export interface MarketProduct {
  id: number
  sellerId: number
  sellerName: string
  sellerAvatarUrl: string | null
  title: string
  category: ProductCategory
  categoryId: number
  categoryLabel: string
  condition: ProductCondition
  price: number
  location: string
  image: string
  description: string
  viewCount?: number
  favoriteCount?: number
}
