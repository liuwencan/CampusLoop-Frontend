import { request } from '@/services/http/client'
import type { OrderDto } from '@/api/order/order.dto'
import type { AlipayPageDto } from './payment.dto'

const ALIPAY_PATH = '/alipay'

export const paymentApi = {
  page: (orderId: number, signal?: AbortSignal) =>
    request<AlipayPageDto>({
      method: 'POST',
      url: `${ALIPAY_PATH}/pay`,
      data: { orderId },
      signal,
    }),
  status: (orderId: number, signal?: AbortSignal) =>
    request<OrderDto>({ method: 'GET', url: `${ALIPAY_PATH}/orders/${orderId}/status`, signal }),
}
