import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import type { MyListing } from '@/modules/market/types/listing.types'
import MyListingCard from './MyListingCard.vue'

const item: MyListing = {
  id: 42,
  title: '校园键盘',
  price: 120,
  condition: '良好',
  location: '图书馆',
  image: '',
  status: 'on-sale',
}
async function render(status: MyListing['status'], readOnly = false) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/items/:id', name: ROUTE_NAMES.itemDetail, component: { template: '<div />' } },
      { path: '/items/:id/edit', name: ROUTE_NAMES.itemEdit, component: { template: '<div />' } },
    ],
  })
  await router.push('/')
  await router.isReady()
  return mount(MyListingCard, {
    props: { item: { ...item, status }, demo: false, busy: false, readOnly },
    global: { plugins: [router] },
  })
}

describe('个人主页商品卡片', () => {
  it('主页在售卡片可查看详情，隐藏管理操作；管理列表仍可下架', async () => {
    const profile = await render('on-sale', true)
    expect(profile.get('a').attributes('href')).toBe('/items/42')
    expect(profile.findAll('button')).toHaveLength(0)
    profile.unmount()
    const management = await render('on-sale')
    expect(management.text()).toContain('编辑商品')
    await management.get('button[aria-label="下架校园键盘"]').trigger('click')
    expect(management.emitted('toggleShelf')).toEqual([[42]])
    management.unmount()
  })

  it('已售出卡片展示状态，不链接到仅支持在售的详情', async () => {
    const wrapper = await render('sold', true)
    expect(wrapper.text()).toContain('已售出')
    expect(wrapper.findAll('a')).toHaveLength(0)
    expect(wrapper.findAll('button')).toHaveLength(0)
    wrapper.unmount()
  })
})
