import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import type { ItemDetail } from '@/modules/market/types/detail.types'
import ItemPurchaseDialog from './ItemPurchaseDialog.vue'

const item: ItemDetail = {
  id: 42,
  title: '键盘',
  categoryLabel: '数码电子',
  condition: '九九新',
  price: 360,
  location: '图书馆',
  description: '功能正常',
  images: [],
  sellerId: 2,
  sellerName: '卖家',
  sellerAvatarUrl: null,
  sellerVerified: null,
  publishedAt: null,
  viewCount: null,
  favoriteCount: null,
  onSale: true,
  approved: true,
  demo: false,
}
let wrapper: VueWrapper
afterEach(() => wrapper?.unmount())

function render() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/orders/:id', name: ROUTE_NAMES.orderDetail, component: { template: '<div />' } },
    ],
  })
  wrapper = mount(ItemPurchaseDialog, {
    props: {
      open: true,
      item,
      location: '图书馆',
      submitting: false,
      failure: '',
      blocked: '',
      order: { id: 5, number: 'CO5', price: 360, deadline: '2026-12-10 10:30:00' },
      paymentState: 'pending',
      paymentLoading: false,
      checkingPayment: false,
      paymentError: '',
    },
    global: { plugins: [router], stubs: { AModal: { template: '<section><slot /></section>' } } },
  })
}

describe('下单后的支付提示', () => {
  it('显示真实金额、待确认状态和继续支付入口，不将订单创建当作付款成功', async () => {
    render()
    expect(wrapper.text()).toContain('应付金额：¥360.00')
    expect(wrapper.text()).toContain('等待确认付款')
    expect(wrapper.text()).not.toContain('支付成功')
    const pay = wrapper.findAll('button').find((button) => button.text() === '继续支付')!
    await pay.trigger('click')
    expect(wrapper.emitted('pay')).toHaveLength(1)
    const check = wrapper.findAll('button').find((button) => button.text().includes('刷新结果'))!
    await check.trigger('click')
    expect(wrapper.emitted('checkPayment')).toHaveLength(1)
    expect(wrapper.get('a').attributes('href')).toBe('/orders/5')
  })

  it('后端确认付款后去掉继续支付入口；错误保留重试入口', async () => {
    render()
    await wrapper.setProps({ paymentState: 'paid' })
    expect(wrapper.text()).toContain('支付成功')
    expect(wrapper.text()).not.toContain('继续支付')
    await wrapper.setProps({ paymentState: 'idle', paymentError: '支付窗口被拦截' })
    expect(wrapper.text()).toContain('支付窗口被拦截')
    expect(wrapper.text()).toContain('继续支付')
  })
})
