import type { ItemDetailDto } from '@/api/item/item.dto'
import { itemImageUrl } from '@/shared/utils/item-image'
import type { FavoriteProduct } from '../types/favorite.types'

export function toFavoriteProduct(dto: ItemDetailDto): FavoriteProduct {
  return {
    id: dto.id,
    title: dto.title,
    price: Number(dto.price),
    condition: dto.conditionLevel,
    location: dto.meetupLocation ?? '',
    image: dto.imageUrls[0] ? itemImageUrl(dto.imageUrls[0]) : '',
    status: dto.status === 'SOLD' ? 'sold' : dto.status === 'ON_SALE' ? 'on-sale' : 'off-shelf',
    demo: false,
  }
}
