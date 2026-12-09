export type ListingStatus = 'on-sale' | 'pending' | 'rejected' | 'off-shelf' | 'sold'
export type ListingFilter = 'all' | 'on-sale' | 'pending' | 'rejected' | 'inactive'

export interface MyListing {
  id: number
  title: string
  price: number
  condition: string
  location: string
  image: string
  status: ListingStatus
  rejectionReason?: string
  views?: number
  favorites?: number
}
