import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import FavoriteCard from './FavoriteCard.vue'
import type { FavoriteProduct } from '../types/favorite.types'

const product: FavoriteProduct = {
  id: 42,
  title: '校园键盘',
  price: 1280,
  condition: '九九新',
  location: '图书馆门口',
  image: '/images/market/product-1.png',
  status: 'on-sale',
  demo: false,
}
function render(overrides: Partial<FavoriteProduct> = {}, removing = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/market/items/:id',
        name: ROUTE_NAMES.itemDetail,
        component: { template: '<div />' },
      },
      {
        path: '/market/demo/:id',
        name: ROUTE_NAMES.demoItemDetail,
        component: { template: '<div />' },
      },
    ],
  })
  return mount(FavoriteCard, {
    props: { product: { ...product, ...overrides }, removing },
    global: { plugins: [router] },
  })
}

describe('收藏商品卡片', () => {
  it('在售商品链接到详情，取消按钮独立发出事件', async () => {
    const wrapper = render()
    expect(wrapper.find('.product-image-link').attributes('href')).toBe('/market/items/42')
    expect(wrapper.text()).toContain('¥1,280.00')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('remove')?.[0]).toEqual([product])
    wrapper.unmount()
  })
  it('已售出和下架商品可移除但不链接到购买详情', () => {
    for (const status of ['sold', 'off-shelf'] as const) {
      const wrapper = render({ status })
      expect(wrapper.findAll('a')).toHaveLength(0)
      expect(wrapper.find('.status-tag').text()).toBe(status === 'sold' ? '已售出' : '已下架')
      expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
      wrapper.unmount()
    }
  })
  it('加载中禁止重复点击，图片失败时展示占位', async () => {
    const wrapper = render({ demo: true }, true)
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.product-title').attributes('href')).toBe('/market/demo/42')
    await wrapper.get('img').trigger('error')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('暂无商品图片')
    wrapper.unmount()
  })
})
