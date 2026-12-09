import type { MyItemDto } from '@/api/item/item.dto'
import { itemImageUrl } from '@/shared/utils/item-image'
import type { MyListing } from '@/modules/market/types/listing.types'

export function toMyListing(dto: MyItemDto): MyListing {
  return {
    id: dto.id,
    title: dto.title,
    price: Number(dto.price),
    condition: dto.conditionLevel,
    location: dto.meetupLocation,
    image: itemImageUrl(dto.imageUrls[0] || ''),
    status:
      dto.itemStatus === 'SOLD'
        ? 'sold'
        : dto.auditStatus === 'REJECTED'
          ? 'rejected'
          : dto.auditStatus === 'PENDING'
            ? 'pending'
            : dto.itemStatus === 'ON_SALE'
              ? 'on-sale'
              : 'off-shelf',
    rejectionReason: dto.rejectionReason || undefined,
    views: dto.viewCount,
    favorites: dto.favoriteCount,
  }
}
