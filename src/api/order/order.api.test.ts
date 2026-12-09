import { afterEach, describe, expect, it } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { httpClient } from '@/services/http/client'
import { orderApi } from './order.api'

const mock = new MockAdapter(httpClient)
afterEach(() => mock.reset())

describe('订单接口契约', () => {
  it('读取订单列表和详情使用后端数字 ID', async () => {
    mock.onGet('/business/orders').reply(200, { success: true, data: [] })
    mock.onGet('/business/orders/42').reply(200, { success: true, data: { id: 42 } })
    await expect(orderApi.list()).resolves.toEqual([])
    await expect(orderApi.detail(42)).resolves.toEqual({ id: 42 })
  })

  it('写操作使用文档规定的路径、请求体和拒绝原因 query', async () => {
    mock.onPost('/business/orders/42/pay').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({ idempotencyKey: 'pay-42' })
      return [200, { success: true, data: { id: 42, orderStatus: 'PAID_WAITING_SELLER' } }]
    })
    mock.onPost('/business/orders/42/reject').reply((config) => {
      expect(config.params).toEqual({ reason: '无法交付' })
      return [200, { success: true, data: { id: 42, orderStatus: 'CANCELLED' } }]
    })
    await expect(orderApi.pay(42, 'pay-42')).resolves.toMatchObject({
      orderStatus: 'PAID_WAITING_SELLER',
    })
    await expect(orderApi.reject(42, '无法交付')).resolves.toMatchObject({
      orderStatus: 'CANCELLED',
    })
  })
})
