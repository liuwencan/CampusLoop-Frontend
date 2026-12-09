export type FavoriteStatus = 'on-sale' | 'sold' | 'off-shelf'
export type FavoriteFilter = 'all' | 'on-sale' | 'inactive'

export interface FavoriteProduct {
  id: number
  title: string
  price: number
  condition: string
  location: string
  image: string
  status: FavoriteStatus
  demo: boolean
}
