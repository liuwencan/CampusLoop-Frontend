export interface ItemDetail {
  id: number
  title: string
  categoryLabel: string
  condition: string
  price: number
  location: string
  description: string
  images: { url: string; label: string }[]
  sellerId: number
  sellerName: string
  sellerAvatarUrl: string | null
  sellerVerified: boolean | null
  publishedAt: string | null
  viewCount: number | null
  favoriteCount: number | null
  onSale: boolean
  approved: boolean
  demo: boolean
}

export interface CreatedOrder {
  id: number
  number: string
  price: number
  deadline: string
}
