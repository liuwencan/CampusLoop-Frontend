import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { Tooltip } from 'ant-design-vue'
import ProductCard from './ProductCard.vue'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'

const product = {
  ...DEMO_PRODUCTS[0]!,
  sellerId: 12,
  sellerName: 'Blackl211',
  sellerAvatarUrl: 'http://119.29.203.49:9011/campusloop/avatar/seller.jpg',
}

describe('市场商品卡片', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false, addListener: vi.fn(), removeListener: vi.fn() }),
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('在标题下展示描述，仅在文字超出当前宽度时提供完整提示', async () => {
    const wrapper = mount(ProductCard, { props: { product, favorite: false } })
    const description = wrapper.get('.product-title-row + .product-description')
    expect(description.text()).toBe(product.description)
    const tooltip = wrapper.getComponent(Tooltip)
    let width = 300
    Object.defineProperties(description.element, {
      clientWidth: { get: () => width },
      scrollWidth: { value: 300 },
    })
    await description.trigger('mouseenter')
    expect(tooltip.props('title')).toBeUndefined()
    await description.trigger('mouseleave')
    width = 150
    await description.trigger('mouseenter')
    expect(tooltip.props('title')).toBe(product.description)
    await wrapper.setProps({ product: { ...product, description: '' } })
    expect(wrapper.find('.product-description').exists()).toBe(false)
    wrapper.unmount()
  })

  it('按成色展示彩色标签，保留在售状态并隐藏交易地点', async () => {
    const wrapper = mount(ProductCard, { props: { product, favorite: false } })
    expect(wrapper.text()).not.toContain(product.location)
    expect(wrapper.get('.sale-tag').text()).toBe('在售')
    expect(wrapper.get('.condition-tag').classes()).toContain('ant-tag-cyan')
    await wrapper.setProps({ product: { ...product, condition: 'VERY_GOOD' } })
    expect(wrapper.get('.condition-tag').text()).toBe('九五新')
    expect(wrapper.get('.condition-tag').classes()).toContain('ant-tag-blue')
    wrapper.unmount()
  })

  it('在标题行右侧展示浏览数与收藏数，区分零值和缺失数据', async () => {
    const wrapper = mount(ProductCard, {
      props: { product: { ...product, viewCount: 44, favoriteCount: 1 }, favorite: false },
    })
    const row = wrapper.get('.product-title-row')
    expect(row.get('.product-title').attributes('title')).toBe(product.title)
    const stats = () =>
      row.findAll('.product-title + .product-stats span').map((span) => span.text())
    expect(stats()).toEqual(['浏览 44', '收藏 1'])
    await wrapper.setProps({ product: { ...product, viewCount: 0, favoriteCount: 0 } })
    expect(stats()).toEqual(['浏览 0', '收藏 0'])
    await wrapper.setProps({ product })
    expect(stats()).toEqual(['浏览 —', '收藏 —'])
    wrapper.unmount()
  })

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
