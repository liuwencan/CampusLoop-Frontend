export type OrderStatus = 'PENDING_PAYMENT' | 'WAITING_HANDOVER' | 'RECEIVED' | 'COMPLETED'

export type OrderListStatus =
  | 'PENDING_PAYMENT'
  | 'WAITING_SELLER_CONFIRMATION'
  | 'WAITING_HANDOVER'
  | 'RECEIVED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'

export interface OrderListItem {
  id: string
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
