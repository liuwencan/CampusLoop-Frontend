export interface CreateOrderDto {
  tradeMethod: 'MEETUP'
  meetupLocation: string
}

export interface OrderDto {
  id: number
  orderNo: string
  itemId: number
  buyerId?: number
  sellerId?: number
  dealPrice: number
  orderStatus: string
  paymentStatus: string
  refundStatus?: string
  paymentDeadlineAt: string
  snapshotTitle: string
  snapshotDescription?: string
  snapshotConditionLevel?: string
  meetupLocation?: string
}
