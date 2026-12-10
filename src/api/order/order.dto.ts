export interface CreateOrderDto {
  meetupLocation: string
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
  paymentStatus: 'UNPAID' | 'PAID' | 'CLOSED'
  refundStatus?: string
  paymentDeadlineAt: string
  snapshot: {
    title: string
    description: string | null
    conditionLevel: string
    imageUrls: string[]
    price: number | string
  } | null
  meetupLocation?: string
}
