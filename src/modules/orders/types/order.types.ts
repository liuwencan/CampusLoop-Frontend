export type OrderStatus = 'PENDING_PAYMENT' | 'WAITING_HANDOVER' | 'COMPLETED' | 'CLOSED'

export type OrderListStatus = OrderStatus

export interface OrderListItem {
  id: number
  canReport: boolean
  role: 'buyer' | 'seller'
  status: OrderListStatus
  orderNo: string
  createdAt: string
  title: string
  location: string
  price: number
  refund: string
  image: string
}

export interface OrderStatusOption {
  value: OrderStatus
  label: string
}
