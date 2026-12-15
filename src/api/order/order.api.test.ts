import { afterEach, describe, expect, it } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { httpClient } from '@/services/http/client'
import { orderApi } from './order.api'

const mock = new MockAdapter(httpClient)
afterEach(() => mock.reset())

describe('订单接口契约', () => {
  it('申请退款使用订单 ID，正文只传退款原因', async () => {
    mock.onPost('/business/orders/42/refund').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ reason: '暂时不需要了' })
      return [200, { success: true, data: { id: 42, refundStatus: 'PROCESSING' } }]
    })
    await expect(orderApi.refund(42, { reason: '暂时不需要了' })).resolves.toEqual({
      id: 42,
      refundStatus: 'PROCESSING',
    })
  })

  it('读取订单列表和详情使用后端数字 ID', async () => {
    mock.onGet('/business/orders').reply(200, { success: true, data: [] })
    mock.onGet('/business/orders/42').reply(200, { success: true, data: { id: 42 } })
    await expect(orderApi.list()).resolves.toEqual([])
    await expect(orderApi.detail(42)).resolves.toEqual({ id: 42 })
  })

  it('下单只提交面交地点，取消和完成使用当前接口', async () => {
    mock.onPost('/business/items/7/orders').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({ meetupLocation: '图书馆' })
      return [200, { success: true, data: { id: 42, orderAmount: 360 } }]
    })
    mock.onPost('/business/orders/42/cancel').reply(200, {
      success: true,
      data: { id: 42, orderStatus: 'CLOSED' },
    })
    mock.onPost('/business/orders/42/complete').reply(200, {
      success: true,
      data: { id: 42, orderStatus: 'COMPLETED' },
    })
    await expect(orderApi.create(7, { meetupLocation: '图书馆' })).resolves.toMatchObject({
      orderAmount: 360,
    })
    await expect(orderApi.cancel(42)).resolves.toMatchObject({ orderStatus: 'CLOSED' })
    await expect(orderApi.complete(42)).resolves.toMatchObject({ orderStatus: 'COMPLETED' })
  })
})
