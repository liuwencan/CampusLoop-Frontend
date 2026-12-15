import type { MyItemDto } from '@/api/item/item.dto'
import { itemImageUrl } from '@/shared/utils/item-image'
import type { MyListing } from '@/modules/market/types/listing.types'

export function toMyListing(dto: MyItemDto): MyListing {
  return {
    id: dto.id,
    title: dto.title,
    description: dto.description,
    price: Number(dto.price),
    condition: dto.conditionLevel,
    location: dto.meetupLocation ?? '',
    image: itemImageUrl(dto.imageUrls[0] || ''),
    status:
      dto.status === 'SOLD'
        ? 'sold'
        : dto.status === 'REJECTED'
          ? 'rejected'
          : dto.status === 'PENDING_REVIEW'
            ? 'pending'
            : dto.status === 'ON_SALE'
              ? 'on-sale'
              : 'off-shelf',
    rejectionReason: dto.rejectionReason || undefined,
    views: dto.viewCount ?? undefined,
    favorites: dto.favoriteCount ?? undefined,
  }
}
