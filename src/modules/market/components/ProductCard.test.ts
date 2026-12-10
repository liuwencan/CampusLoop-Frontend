import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ProductCard from './ProductCard.vue'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'

const product = {
  ...DEMO_PRODUCTS[0]!,
  sellerId: 12,
  sellerName: 'Blackl211',
  sellerAvatarUrl: 'http://119.29.203.49:9011/campusloop/avatar/seller.jpg',
}

describe('市场商品卡片卖家信息', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }),
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('展示卖家头像和昵称，同时保留商品预览与收藏操作', async () => {
    const wrapper = mount(ProductCard, { props: { product, favorite: false } })
    expect(wrapper.get('.seller-name').text()).toBe('Blackl211')
    expect(wrapper.get('.seller-name').attributes('title')).toBe('Blackl211')
    const avatar = wrapper.get('.product-seller img')
    expect(avatar.attributes('src')).toBe(product.sellerAvatarUrl)
    expect(avatar.attributes('alt')).toBe('Blackl211的头像')
    await wrapper.get('.product-title').trigger('click')
    expect(wrapper.emitted('preview')).toEqual([[product]])
    await wrapper.get('.favorite-button').trigger('click')
    expect(wrapper.emitted('favorite')).toEqual([[product.id]])
    wrapper.unmount()
  })

  it('头像为空或加载失败时显示默认图标，换卖家后重新加载头像', async () => {
    const wrapper = mount(ProductCard, {
      props: {
        product: { ...product, sellerName: '卖家', sellerAvatarUrl: null },
        favorite: false,
      },
    })
    expect(wrapper.find('.product-seller img').exists()).toBe(false)
    expect(wrapper.find('.product-seller .anticon-user').exists()).toBe(true)
    expect(wrapper.get('.seller-name').text()).toBe('卖家')
    await wrapper.setProps({ product })
    await wrapper.get('.product-seller img').trigger('error')
    expect(wrapper.find('.product-seller img').exists()).toBe(false)
    expect(wrapper.find('.product-seller .anticon-user').exists()).toBe(true)
    const nextSeller = {
      ...product,
      sellerId: 13,
      sellerAvatarUrl: `${product.sellerAvatarUrl}?v=2`,
    }
    await wrapper.setProps({ product: nextSeller })
    expect(wrapper.get('.product-seller img').attributes('src')).toBe(nextSeller.sellerAvatarUrl)
    wrapper.unmount()
  })
})
