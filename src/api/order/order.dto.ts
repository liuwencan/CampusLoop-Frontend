export interface CreateOrderDto {
  meetupLocation: string
}

export interface RefundRequestDto {
  reason: string
}

export interface ItemSnapshotDto {
  id: number
  title: string
  description: string | null
  price: number | string
  categoryName: string | null
  conditionLevel: string
  imageUrls: string[]
  createdAt: string | null
}

export interface OrderDto {
  id: number
  orderNo: string
  itemId: number
  buyerId: number
  sellerId: number
  orderAmount: number | string
  itemTitle: string
  itemDescription: string | null
  itemImageUrls: string[]
  itemPrice: number | string
  orderStatus: 'PENDING_PAYMENT' | 'WAITING_HANDOVER' | 'COMPLETED' | 'CLOSED'
  paymentStatus: 'UNPAID' | 'PAID' | 'PAYMENT_FAILED' | 'CLOSED'
  refundStatus?: 'NONE' | 'PROCESSING' | 'FAILED' | 'SUCCESS'
  paymentDeadlineAt: string
  createdAt?: string
  paidAt?: string | null
  alipayTradeNo?: string | null
  refundNo?: string | null
  refundReason?: string | null
  refundedAt?: string | null
  completedAt?: string | null
  closedAt?: string | null
  closeReason?: string | null
  snapshot: ItemSnapshotDto | null
  meetupLocation?: string
}
