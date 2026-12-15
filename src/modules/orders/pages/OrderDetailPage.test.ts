import { afterEach, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { orderApi } from '@/api/order/order.api'
import type { OrderDto } from '@/api/order/order.dto'
import { paymentApi } from '@/api/payment/payment.api'
import { useAuthStore } from '@/modules/auth'
import { ReportButton } from '@/modules/reports'
import OrdersPanel from '../components/OrdersPanel.vue'
import { ApiError } from '@/services/http/error'
import { routes } from '@/router/routes'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import OrderDetailPage from './OrderDetailPage.vue'

const order: OrderDto = {
  id: 42,
  orderNo: 'CO-test-42',
  itemId: 83,
  buyerId: 1,
  sellerId: 2,
  itemTitle: '无线键盘',
  itemDescription: null,
  itemImageUrls: [],
  itemPrice: 266,
  orderAmount: 266,
  orderStatus: 'PENDING_PAYMENT',
  paymentStatus: 'UNPAID',
  refundStatus: 'NONE',
  createdAt: '2026-12-15T11:09:20',
  paymentDeadlineAt: '2026-12-15T11:39:20',
  meetupLocation: '图书馆南门',
  snapshot: null,
}
let wrapper: VueWrapper

afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

async function render(userId = order.buyerId, list = false) {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
  const router = createRouter({ history: createMemoryHistory(), routes })
  const pinia = createPinia()
  useAuthStore(pinia).user = {
    id: userId,
    displayName: '测试用户',
    username: null,
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  await router.push(
    list ? '/account?panel=orders' : { name: ROUTE_NAMES.orderDetail, params: { id: '42' } },
  )
  wrapper = mount(list ? OrdersPanel : OrderDetailPage, {
    global: {
      plugins: [pinia, router],
      stubs: {
        MarketUserMenu: true,
        AModal: {
          props: { open: Boolean, okText: String },
          template:
            '<section v-if="open"><slot /><button v-if="okText" class="confirm" @click="$emit(&quot;ok&quot;)">{{ okText }}</button></section>',
        },
      },
    },
  })
  await flushPromises()
}

it.each([true, false])('订单举报使用订单数字 ID，且仅对参与者显示（列表 %s）', async (list) => {
  if (list)
    vi.spyOn(orderApi, 'list').mockResolvedValueOnce([
      order,
      { ...order, id: 44, buyerId: 3, sellerId: 4 },
    ])
  else vi.spyOn(paymentApi, 'status').mockResolvedValueOnce(order)
  await render(list ? order.buyerId : order.sellerId, list)
  expect(wrapper.findAllComponents(ReportButton)).toHaveLength(1)
  expect(wrapper.getComponent(ReportButton).props()).toMatchObject({
    targetType: 'ORDER',
    targetId: order.id,
    targetName: order.orderNo,
  })
})

it('订单详情顶部只显示一个首页标志，加载失败时仍能从正文返回订单列表', async () => {
  vi.spyOn(paymentApi, 'status').mockRejectedValueOnce(new Error('加载失败'))
  await render()
  expect(wrapper.findAll('header')).toHaveLength(1)
  expect(wrapper.get('header a[aria-label="循物市场首页"]').attributes('href')).toBe('/market')
  expect(wrapper.text()).not.toContain('欢迎让校园闲置循环起来')
  expect(wrapper.get('header').text()).not.toContain('返回订单列表')
  expect(wrapper.get('main').text()).toContain('订单加载失败')
  const back = wrapper.get('main a')
  expect(back.text()).toBe('返回订单列表')
  expect(back.attributes('href')).toBe('/account?panel=orders')
})

it('订单编号只出现在订单信息中，点击才请求对应订单并展示下单快照', async () => {
  vi.spyOn(paymentApi, 'status').mockResolvedValueOnce(order)
  const detail = vi.spyOn(orderApi, 'detail').mockResolvedValueOnce({
    ...order,
    snapshot: {
      id: 7,
      title: '快照键盘',
      description: '下单时的商品描述',
      price: 266,
      categoryName: '数码电子',
      conditionLevel: 'VERY_GOOD',
      imageUrls: ['https://example.com/keyboard.jpg'],
      createdAt: order.createdAt!,
    },
  })
  await render()
  expect(wrapper.text().split(order.orderNo)).toHaveLength(2)
  const info = wrapper.get('.order-sections').text()
  for (const value of [order.orderNo, '图书馆南门', '2026-12-15 11:09:20', '未支付', '无退款']) {
    expect(info).toContain(value)
  }
  expect(info).not.toMatch(/UNPAID|NONE/)
  expect(detail).not.toHaveBeenCalled()
  expect(wrapper.find('.snapshot-card').exists()).toBe(false)
  await wrapper.get('.snapshot-trigger').trigger('click')
  await flushPromises()
  expect(detail).toHaveBeenCalledWith(42)
  const card = wrapper.get('.snapshot-card')
  expect(card.get('img').attributes('src')).toBe('https://example.com/keyboard.jpg')
  for (const value of ['快照键盘', '下单时的商品描述', '九五新', '数码电子', '¥266.00']) {
    expect(card.text()).toContain(value)
  }
})

it('快照请求失败时可重试，缺少快照时不以其他商品信息代替', async () => {
  vi.spyOn(paymentApi, 'status').mockResolvedValueOnce(order)
  const detail = vi
    .spyOn(orderApi, 'detail')
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(order)
  await render()
  await wrapper.get('.snapshot-trigger').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('商品快照加载失败')
  await wrapper.get('.snapshot-body button').trigger('click')
  await flushPromises()
  expect(detail).toHaveBeenCalledTimes(2)
  expect(wrapper.get('.snapshot-body').text()).toContain('该订单暂无商品快照')
  expect(wrapper.find('.snapshot-card').exists()).toBe(false)
})

it('退款完成后展示实际交易时间和关闭原因，隐藏支付截止时间', async () => {
  vi.spyOn(paymentApi, 'status').mockResolvedValueOnce({
    ...order,
    orderStatus: 'CLOSED',
    paymentStatus: 'PAID',
    refundStatus: 'SUCCESS',
    paidAt: '2026-12-15T11:12:00',
    refundedAt: '2026-12-15T12:30:00',
    closeReason: '交易取消',
  })
  await render()
  const info = wrapper.get('.order-sections').text()
  for (const value of [
    '已支付',
    '退款成功',
    '2026-12-15 11:12:00',
    '2026-12-15 12:30:00',
    '交易取消',
  ]) {
    expect(info).toContain(value)
  }
  expect(info).not.toMatch(/支付截止|PAID|SUCCESS/)
})

const paid: OrderDto = {
  ...order,
  orderStatus: 'WAITING_HANDOVER',
  paymentStatus: 'PAID',
  alipayTradeNo: 'trade-42',
}

async function openRefund() {
  const button = wrapper
    .findAll('.order-actions button')
    .find((entry) => entry.text().includes('退款'))
  expect(button).toBeDefined()
  await button!.trigger('click')
  return wrapper.get('textarea')
}

it('买家可申请全额退款，校验原因，拦截重复提交，处理中不能确认完成', async () => {
  vi.spyOn(paymentApi, 'status')
    .mockResolvedValueOnce(paid)
    .mockResolvedValueOnce({ ...paid, orderStatus: 'CLOSED', refundStatus: 'SUCCESS' })
  let finish!: (result: OrderDto) => void
  const refund = vi.spyOn(orderApi, 'refund').mockReturnValueOnce(
    new Promise<OrderDto>((resolve) => {
      finish = resolve
    }),
  )
  await render()
  expect(wrapper.text()).toContain('确认完成交易')
  expect(wrapper.text()).toContain('申请退款')
  const reason = await openRefund()
  expect(wrapper.get('.refund-form').text()).toContain('¥266.00')
  await reason.setValue('  ')
  await wrapper.get('.confirm').trigger('click')
  expect(refund).not.toHaveBeenCalled()
  await reason.setValue(' 暂时不需要了 ')
  await wrapper.get('.confirm').trigger('click')
  await wrapper.get('.confirm').trigger('click')
  expect(refund).toHaveBeenCalledTimes(1)
  expect(refund).toHaveBeenCalledWith(42, { reason: '暂时不需要了' })
  finish({ ...paid, refundStatus: 'PROCESSING' })
  await flushPromises()
  expect(wrapper.text()).toContain('退款处理中')
  expect(wrapper.text()).not.toMatch(/申请退款|确认完成交易/)
  await wrapper.get('.refresh-button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('已关闭')
  expect(wrapper.text()).toContain('退款成功')
})

it('接口异常时保留填写内容，重试成功后立即更新订单', async () => {
  vi.spyOn(paymentApi, 'status').mockResolvedValueOnce(paid)
  vi.spyOn(orderApi, 'refund')
    .mockRejectedValueOnce(new ApiError('请稍后再试', 'BUSY'))
    .mockResolvedValueOnce({ ...paid, orderStatus: 'CLOSED', refundStatus: 'SUCCESS' })
  await render()
  const reason = await openRefund()
  await reason.setValue('时间冲突')
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(wrapper.get('.refund-form').text()).toContain('请稍后再试')
  expect(reason.element.value).toBe('时间冲突')
  await wrapper.get('.confirm').trigger('click')
  await flushPromises()
  expect(wrapper.find('.refund-form').exists()).toBe(false)
  expect(wrapper.text()).toContain('退款成功')
  expect(wrapper.text()).toContain('已关闭')
})

it('退款失败的订单沿用原退款原因重试，不能确认完成', async () => {
  vi.spyOn(paymentApi, 'status').mockResolvedValueOnce({
    ...paid,
    refundStatus: 'FAILED',
    refundReason: '无法面交',
  })
  await render()
  expect(wrapper.text()).toContain('重试退款')
  expect(wrapper.text()).not.toContain('确认完成交易')
  const reason = await openRefund()
  expect(reason.element.readOnly).toBe(true)
  expect(reason.element.value).toBe('无法面交')
})

it.each([
  ['卖家', paid.sellerId, paid],
  ['待支付', order.buyerId, order],
  ['已完成', order.buyerId, { ...paid, orderStatus: 'COMPLETED' }],
  ['已关闭', order.buyerId, { ...paid, orderStatus: 'CLOSED' }],
] satisfies [string, number, OrderDto][])('%s不显示买家的待交付操作', async (_, userId, result) => {
  vi.spyOn(paymentApi, 'status').mockResolvedValueOnce(result)
  await render(userId)
  expect(wrapper.get('.order-actions').text()).not.toMatch(/申请退款|重试退款|确认完成交易/)
})
