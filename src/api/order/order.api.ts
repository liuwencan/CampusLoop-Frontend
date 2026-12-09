import { request } from '@/services/http/client'
import type { CreateOrderDto, OrderDto } from './order.dto'

export const orderApi = {
  list: () => request<OrderDto[]>({ method: 'GET', url: '/business/orders' }),
  detail: (id: number) => request<OrderDto>({ method: 'GET', url: `/business/orders/${id}` }),
  create: (itemId: number, data: CreateOrderDto) =>
    request<OrderDto>({ method: 'POST', url: `/business/items/${itemId}/orders`, data }),
  accept: (id: number) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/accept` }),
  receive: (id: number) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/receive` }),
  complete: (id: number) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/complete` }),
  cancel: (id: number) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/cancel` }),
  pay: (id: number, idempotencyKey: string) =>
    request<OrderDto>({
      method: 'POST',
      url: `/business/orders/${id}/pay`,
      data: { idempotencyKey },
    }),
  reject: (id: number, reason: string) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/reject`, params: { reason } }),
}
