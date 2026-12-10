import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { RouterLinkStub } from '@vue/test-utils'
import ProfileListingCard from './ProfileListingCard.vue'
import type { MyListing } from '@/modules/market/types/listing.types'

const item: MyListing = {
  id: 42,
  title: '校园键盘',
  price: 120,
  condition: '良好',
  location: '',
  image: '',
  status: 'sold',
}

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('主页卡片商品状态', () => {
  it('已售出商品不显示在售标签，也不提供详情链接；状态更新后同步恢复在售展示', async () => {
    const wrapper = mount(ProfileListingCard, {
      props: { item, sellerName: '同学' },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    expect(wrapper.get('.product-price-row .ant-tag').text()).toBe('已售出')
    expect(wrapper.find('.sold-badge').text()).toBe('已售出')
    expect(wrapper.text()).not.toContain('在售')
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
    await wrapper.setProps({ item: { ...item, status: 'on-sale' } })
    expect(wrapper.get('.product-price-row .ant-tag').text()).toBe('在售')
    expect(wrapper.find('.sold-badge').exists()).toBe(false)
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(true)
    wrapper.unmount()
  })
})
