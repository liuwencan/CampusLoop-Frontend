import { afterEach, describe, expect, it } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { configureHttpAuth, httpClient } from '@/services/http/client'
import { paymentApi } from './payment.api'

const mock = new MockAdapter(httpClient)
afterEach(() => {
  mock.reset()
  configureHttpAuth({ getToken: () => null, onUnauthorized: () => {} })
})

describe('支付宝沙箱接口', () => {
  it('通过统一客户端携带登录态，只传订单 ID 并完整保留 HTML', async () => {
    configureHttpAuth({ getToken: () => 'test-session', onUnauthorized: () => {} })
    const page = {
      orderId: 42,
      orderNo: 'CO42',
      formHtml: '<form></form><script>document.forms[0].submit()</script>',
    }
    mock.onPost('/alipay/pay').reply((config) => {
      expect(config.headers?.Authorization).toBe('Bearer test-session')
      expect(JSON.parse(config.data as string)).toEqual({ orderId: 42 })
      return [200, { success: true, data: page }]
    })
    await expect(paymentApi.page(42)).resolves.toEqual(page)
  })

  it('使用主动查单接口确认付款，不调用通知接口或旧模拟支付接口', async () => {
    mock
      .onGet('/alipay/orders/42/status')
      .reply(200, { success: true, data: { id: 42, paymentStatus: 'PAID' } })
    await expect(paymentApi.status(42)).resolves.toMatchObject({ id: 42, paymentStatus: 'PAID' })
    expect(mock.history.post).toHaveLength(0)
  })

  it('统一传播业务错误，不能把 HTTP 200 当支付成功', async () => {
    mock
      .onPost('/alipay/pay')
      .reply(200, { success: false, errorCode: 'RESOURCE_CONFLICT', message: '订单已关闭' })
    await expect(paymentApi.page(42)).rejects.toMatchObject({ message: '订单已关闭' })
  })
})
