import { request } from '@/services/http/client'
import type { CreateOrderDto, OrderDto } from './order.dto'

export const orderApi = {
  list: () => request<OrderDto[]>({ method: 'GET', url: '/business/orders' }),
  detail: (id: number) => request<OrderDto>({ method: 'GET', url: `/business/orders/${id}` }),
  create: (itemId: number, data: CreateOrderDto) =>
    request<OrderDto>({ method: 'POST', url: `/business/items/${itemId}/orders`, data }),
  complete: (id: number) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/complete` }),
  cancel: (id: number) =>
    request<OrderDto>({ method: 'POST', url: `/business/orders/${id}/cancel` }),
}
