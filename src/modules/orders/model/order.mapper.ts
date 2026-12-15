import type { ItemSnapshotDto, OrderDto } from '@/api/order/order.dto'
import { conditionLabel } from '@/modules/market'
import { itemImageUrl } from '@/shared/utils/item-image'

const PAYMENT_LABELS: Record<OrderDto['paymentStatus'], string> = {
  UNPAID: '未支付',
  PAID: '已支付',
  PAYMENT_FAILED: '支付失败',
  CLOSED: '支付已关闭',
}
const REFUND_LABELS: Record<NonNullable<OrderDto['refundStatus']>, string> = {
  NONE: '无退款',
  PROCESSING: '退款中',
  FAILED: '退款失败',
  SUCCESS: '退款成功',
}

export function refundLabel(status: OrderDto['refundStatus']): string {
  return (status && REFUND_LABELS[status]) || '状态未知'
}

function formatTime(value?: string | null): string {
  return value?.replace('T', ' ').slice(0, 19) || ''
}

function fields(values: Record<string, string | null | undefined>) {
  return Object.entries(values).filter(([, value]) => Boolean(value))
}

export function toOrderDetail(order: OrderDto) {
  return {
    title: order.itemTitle || '未提供商品名称',
    cover: itemImageUrl(order.itemImageUrls?.[0] || ''),
    amount: Number(order.orderAmount).toFixed(2),
    sections: {
      订单信息: fields({
        订单编号: order.orderNo,
        下单时间: formatTime(order.createdAt) || '未提供',
        交易方式: '校内面交',
        面交地点: order.meetupLocation || '待约定',
        完成时间: formatTime(order.completedAt),
        关闭时间: formatTime(order.closedAt),
        关闭原因: order.closeReason,
      }),
      支付信息: fields({
        支付状态: PAYMENT_LABELS[order.paymentStatus] || '状态未知',
        支付截止:
          order.orderStatus === 'PENDING_PAYMENT' ? formatTime(order.paymentDeadlineAt) : '',
        支付时间: formatTime(order.paidAt),
        支付宝交易号: order.alipayTradeNo,
        退款状态: refundLabel(order.refundStatus),
        退款单号: order.refundNo,
        退款原因: order.refundReason,
        退款时间: formatTime(order.refundedAt),
      }),
    },
  }
}

export function toItemSnapshot(snapshot: ItemSnapshotDto) {
  return {
    title: snapshot.title,
    price: Number(snapshot.price).toFixed(2),
    category: snapshot.categoryName || '未分类',
    condition: conditionLabel(snapshot.conditionLevel) || '未提供',
    description: snapshot.description || '下单时未提供商品描述。',
    createdAt: formatTime(snapshot.createdAt),
    images: (snapshot.imageUrls || [])
      .map(itemImageUrl)
      .filter(Boolean)
      .map((url, index) => ({
        url,
        label: `图片 ${index + 1}`,
      })),
  }
}
