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
  sellerVerified: boolean | null
  publishedAt: string | null
  contactVisibility: string
  onSale: boolean
  approved: boolean
  demo: boolean
}

export interface CreatedOrder {
  number: string
  price: number
  deadline: string
}
