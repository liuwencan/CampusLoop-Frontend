import type { ItemDetailDto } from '@/api/item/item.dto'
import { conditionLabel, MARKET_CATEGORIES } from '@/modules/market/constants/market'
import type { ItemDetail } from '@/modules/market/types/detail.types'
import type { MarketProduct } from '@/modules/market/types/market.types'
import { itemImageUrl, mainItemImageUrl } from '@/shared/utils/item-image'

export { itemImageUrl, mainItemImageUrl } from '@/shared/utils/item-image'

export function toItemDetail(dto: ItemDetailDto, categoryLabel: string): ItemDetail {
  return {
    id: dto.id,
    title: dto.title,
    categoryLabel,
    condition: conditionLabel(dto.conditionLevel),
    price: Number(dto.price),
    location: dto.meetupLocation ?? '',
    description: dto.description,
    images: (dto.mainImageUrl
      ? [dto.mainImageUrl, ...dto.imageUrls.filter((key) => key !== dto.mainImageUrl)]
      : dto.imageUrls
    ).map((key, index) => ({
      url: index === 0 && dto.mainImageUrl ? mainItemImageUrl(key) : itemImageUrl(key),
      label: `商品实拍 ${index + 1}`,
    })),
    sellerId: dto.sellerId,
    sellerName: dto.sellerNickname?.trim() || '卖家',
    sellerAvatarUrl: itemImageUrl(dto.sellerAvatarUrl?.trim() || '') || null,
    sellerVerified: null,
    publishedAt: dto.createdAt?.replace('T', ' ') || null,
    viewCount: dto.viewCount ?? null,
    favoriteCount: dto.favoriteCount ?? null,
    onSale: dto.status === 'ON_SALE',
    approved: dto.status === 'ON_SALE',
    demo: false,
  }
}

export function toDemoDetail(product: MarketProduct): ItemDetail {
  return {
    ...product,
    categoryLabel:
      MARKET_CATEGORIES.find((item) => item.value === product.category)?.label || '其他',
    images: [
      { url: product.image, label: '正面实拍' },
      ...(product.id === 1
        ? [
            { url: '/images/market/keyboard-angle.png', label: '侧面角度' },
            { url: '/images/market/keyboard-keycaps.png', label: '键帽细节' },
            { url: '/images/market/keyboard-accessories.png', label: '原装配件' },
          ]
        : []),
    ],
    description:
      product.id === 1
        ? '今年 9 月入手的 75% 配列无线机械键盘，茶轴手感轻盈不吵室友，平时仅在宿舍写代码和论文使用，键帽无打油、无磕碰划痕。支持蓝牙三设备切换与 2.4G 无线连接。\n\n原装包装盒、USB-C 编织连接线、拔轴拔键器均齐全。工作日晚上或周末可在紫金港东区教学楼一楼大厅当面验货试敲，满意后再确认收货。'
        : product.description,
    sellerId: 2048,
    sellerName: '林同学',
    sellerAvatarUrl: null,
    sellerVerified: true,
    publishedAt: '2026-12-06 19:20',
    viewCount: null,
    favoriteCount: null,
    onSale: true,
    approved: true,
    demo: true,
  }
}
