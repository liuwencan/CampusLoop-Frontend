import { describe, expect, it, vi } from 'vitest'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'
import type { ItemDetailDto } from '@/api/item/item.dto'
import { itemImageUrl, mainItemImageUrl, toDemoDetail, toItemDetail } from './detail.mapper'

const dto: ItemDetailDto = {
  id: 42,
  sellerId: 8,
  categoryId: 12,
  title: '相机',
  description: '可正常使用',
  price: 399,
  conditionLevel: '九五新',
  meetupLocation: '图书馆大厅',
  imageUrls: ['items/camera one.png', '../private.png'],
  tradeMethod: 'MEETUP',
  status: 'ON_SALE',
}

describe('商品详情适配', () => {
  it('保留真实接口字段并转换成展示模型', () => {
    expect(toItemDetail(dto, '摄影影音')).toMatchObject({
      id: 42,
      sellerId: 8,
      sellerName: '卖家',
      sellerAvatarUrl: null,
      categoryLabel: '摄影影音',
      price: 399,
      sellerVerified: null,
      publishedAt: null,
      viewCount: null,
      favoriteCount: null,
      demo: false,
    })
  })
  it('展示后端卖家昵称、头像与编号，不推断认证状态', () => {
    const sellerAvatarUrl = 'http://119.29.203.49:9011/campusloop/avatar/20261210/seller.jpg'
    expect(
      toItemDetail(
        { ...dto, sellerId: 12, sellerNickname: 'Blackl211', sellerAvatarUrl },
        '生活用品',
      ),
    ).toMatchObject({
      sellerId: 12,
      sellerName: 'Blackl211',
      sellerAvatarUrl,
      sellerVerified: null,
    })
  })
  it('昵称或头像缺失时保留默认展示，不接受非图片 URL 协议', () => {
    expect(
      toItemDetail({ ...dto, sellerNickname: '  ', sellerAvatarUrl: null }, '其他'),
    ).toMatchObject({ sellerName: '卖家', sellerAvatarUrl: null })
    expect(
      toItemDetail({ ...dto, sellerAvatarUrl: 'javascript:alert(1)' }, '其他').sellerAvatarUrl,
    ).toBeNull()
  })
  it('使用后端发布时间和统计，保留零收藏且不转换无时区时间', () => {
    expect(
      toItemDetail(
        { ...dto, createdAt: '2026-12-10T00:43:43', viewCount: 34, favoriteCount: 0 },
        '数码设备',
      ),
    ).toMatchObject({
      publishedAt: '2026-12-10 00:43:43',
      viewCount: 34,
      favoriteCount: 0,
    })
  })
  it('只从配置的可信图片网关生成商品图片地址', () => {
    vi.stubEnv('VITE_ITEM_IMAGE_BASE_URL', 'https://images.example.test/campus')
    expect(itemImageUrl('items/camera one.png')).toBe(
      'https://images.example.test/campus/items/camera%20one.png',
    )
    expect(itemImageUrl('../private.png')).toBe('')
    vi.unstubAllEnvs()
    expect(itemImageUrl('items/camera.png')).toBe('')
    expect(itemImageUrl('//tracker.example.test/pixel')).toBe('')
  })
  it('主图 URL 兼容旧的相对路径', () => {
    expect(mainItemImageUrl('/community/avatar/20260505/defaultAvatar2.png')).toBe(
      'http://119.29.203.49:9011/community/avatar/20260505/defaultAvatar2.png',
    )
    expect(mainItemImageUrl('../private.png')).toBe('')
  })
  it('演示商品有明确标记和参考图', () => {
    expect(toDemoDetail(DEMO_PRODUCTS[0]!)).toMatchObject({
      demo: true,
      sellerName: '林同学',
      sellerVerified: true,
    })
    expect(toDemoDetail(DEMO_PRODUCTS[0]!).images.map((image) => image.url)).toEqual([
      '/images/market/product-1.png',
      '/images/market/keyboard-angle.png',
      '/images/market/keyboard-keycaps.png',
      '/images/market/keyboard-accessories.png',
    ])
  })
})
