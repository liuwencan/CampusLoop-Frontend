import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { paymentApi } from '@/api/payment/payment.api'
import type { OrderDto } from '@/api/order/order.dto'
import { useAuthStore } from '@/modules/auth'
import { ApiError } from '@/services/http/error'
import { openPaymentWindow, type PaymentWindow } from '../services/payment-window'
import { useAlipayPayment } from './useAlipayPayment'

vi.mock('@/api/payment/payment.api', () => ({ paymentApi: { page: vi.fn(), status: vi.fn() } }))
vi.mock('../services/payment-window', () => ({ openPaymentWindow: vi.fn() }))

const pending: OrderDto = {
  id: 5,
  orderNo: 'CO5',
  itemId: 42,
  buyerId: 1,
  sellerId: 2,
  orderAmount: '360.00',
  itemTitle: '键盘',
  itemDescription: '',
  itemImageUrls: [],
  itemPrice: 360,
  snapshot: null,
  orderStatus: 'PENDING_PAYMENT',
  paymentStatus: 'UNPAID',
  refundStatus: 'NONE',
  paymentDeadlineAt: '2026-12-10T10:30:00',
}
let scope: EffectScope
let payment: ReturnType<typeof useAlipayPayment>
let popup: PaymentWindow
const update = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  setActivePinia(createPinia())
  useAuthStore().token = 'payment-session'
  popup = { closed: false, close: vi.fn(), focus: vi.fn(), render: vi.fn() }
  vi.mocked(openPaymentWindow).mockReturnValue(popup)
  vi.mocked(paymentApi.page).mockResolvedValue({
    orderId: 5,
    orderNo: 'CO5',
    formHtml: '<form></form><script>document.forms[0].submit()</script>',
  })
  vi.mocked(paymentApi.status).mockResolvedValue(pending)
  scope = effectScope()
  payment = scope.run(() => useAlipayPayment(update))!
})
afterEach(() => {
  scope.stop()
  vi.useRealTimers()
})

describe('支付表单与付款状态', () => {
  it('点击同步打开窗口，完整渲染 HTML；打开页面本身不代表已付款', async () => {
    const request = payment.startPayment(5)
    expect(openPaymentWindow).toHaveBeenCalledTimes(1)
    expect(payment.paymentState.value).toBe('opening')
    await request
    expect(popup.render).toHaveBeenCalledWith(expect.stringContaining('<script>'))
    expect(payment.paymentState.value).toBe('pending')
    expect(update).not.toHaveBeenCalled()
  })

  it('每四秒主动查单，后端确认付款后停止轮询', async () => {
    await payment.startPayment(5)
    await vi.advanceTimersByTimeAsync(4000)
    expect(paymentApi.status).toHaveBeenCalledTimes(1)
    expect(payment.paymentState.value).toBe('pending')
    vi.mocked(paymentApi.status).mockResolvedValueOnce({
      ...pending,
      orderStatus: 'WAITING_HANDOVER',
      paymentStatus: 'PAID',
    })
    await vi.advanceTimersByTimeAsync(4000)
    expect(payment.paymentState.value).toBe('paid')
    await vi.advanceTimersByTimeAsync(12000)
    expect(paymentApi.status).toHaveBeenCalledTimes(2)
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ paymentStatus: 'PAID' }))
  })

  it('查单故障保留待确认状态，允许手动重试，不误报支付失败', async () => {
    await payment.startPayment(5)
    vi.mocked(paymentApi.status).mockRejectedValueOnce(new ApiError('网络异常', 'NETWORK_ERROR'))
    await vi.advanceTimersByTimeAsync(4000)
    expect(payment.paymentState.value).toBe('pending')
    expect(payment.paymentError.value).toContain('暂未确认支付结果')
    await vi.advanceTimersByTimeAsync(8000)
    expect(paymentApi.status).toHaveBeenCalledTimes(1)
    await payment.refreshPayment()
    expect(payment.paymentError.value).toBe('')
    expect(paymentApi.status).toHaveBeenCalledTimes(2)
  })

  it('关闭支付窗口后再查一次并停止自动查询，仍可手动确认', async () => {
    await payment.startPayment(5)
    Object.defineProperty(popup, 'closed', { value: true })
    await vi.advanceTimersByTimeAsync(12000)
    expect(paymentApi.status).toHaveBeenCalledTimes(1)
    expect(payment.paymentState.value).toBe('pending')
    await payment.refreshPayment()
    expect(paymentApi.status).toHaveBeenCalledTimes(2)
  })

  it('已关闭或退款订单不会误报支付成功', async () => {
    await payment.startPayment(5)
    vi.mocked(paymentApi.status).mockResolvedValueOnce({
      ...pending,
      orderStatus: 'CLOSED',
      paymentStatus: 'PAID',
      refundStatus: 'SUCCESS',
    })
    await payment.refreshPayment()
    expect(payment.paymentState.value).toBe('closed')
    await vi.advanceTimersByTimeAsync(8000)
    expect(paymentApi.status).toHaveBeenCalledTimes(1)
  })

  it('并发点击只获取一次表单，已打开的支付窗口复用', async () => {
    await Promise.all([payment.startPayment(5), payment.startPayment(5)])
    expect(paymentApi.page).toHaveBeenCalledTimes(1)
    await payment.startPayment(5)
    expect(paymentApi.page).toHaveBeenCalledTimes(1)
    expect(popup.focus).toHaveBeenCalledTimes(1)
  })

  it('弹窗被拦截时不请求支付页面', async () => {
    vi.mocked(openPaymentWindow).mockImplementationOnce(() => {
      throw new ApiError('请允许弹窗', 'PAYMENT_WINDOW_BLOCKED')
    })
    await payment.startPayment(5)
    expect(paymentApi.page).not.toHaveBeenCalled()
    expect(payment.paymentError.value).toBe('请允许弹窗')
  })

  it.each([
    { orderId: 6, formHtml: '<form></form>' },
    { orderId: 5, formHtml: '' },
  ])('拒绝订单不匹配或空表单 %j', async (page) => {
    vi.mocked(paymentApi.page).mockResolvedValueOnce({ ...page, orderNo: 'CO5' })
    await payment.startPayment(5)
    expect(popup.render).not.toHaveBeenCalled()
    expect(popup.close).toHaveBeenCalled()
    expect(payment.paymentError.value).toContain('支付页面无效')
  })

  it('离开页面时停止轮询，账号切换后忽略迟到的支付 HTML', async () => {
    let resolve!: (page: Awaited<ReturnType<typeof paymentApi.page>>) => void
    vi.mocked(paymentApi.page).mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    const request = payment.startPayment(5)
    useAuthStore().token = 'another-session'
    resolve({ orderId: 5, orderNo: 'CO5', formHtml: '<form></form>' })
    await request
    expect(popup.render).not.toHaveBeenCalled()
    expect(popup.close).toHaveBeenCalled()
    await payment.startPayment(5)
    scope.stop()
    await vi.advanceTimersByTimeAsync(12000)
    expect(paymentApi.status).not.toHaveBeenCalled()
  })
})
