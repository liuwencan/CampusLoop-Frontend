import type { ChatMessageDto, ChatNoticeExtraDto, NoticePreviewDto } from '@/api/chat/chat.dto'
import type { ChatNotice, NoticeAction } from '../types/chat.types'
import { mainItemImageUrl } from '@/shared/utils/item-image'

const NOTICE_ACTIONS: Record<string, NoticeAction['type'] | null> = {
  ITEM_REVIEW_APPROVED: 'VIEW_MY_ITEM',
  ITEM_REVIEW_REJECTED: 'EDIT_ITEM',
  ITEM_FORCE_OFF_SHELF: 'VIEW_MY_ITEM',
  CAMPUS_AUTH_APPROVED: 'VIEW_CAMPUS_AUTH',
  CAMPUS_AUTH_REJECTED: 'VIEW_CAMPUS_AUTH',
  REAL_AUTH_APPROVED: 'VIEW_REAL_AUTH',
  REAL_AUTH_REJECTED: 'VIEW_REAL_AUTH',
  ORDER_CREATED: 'VIEW_ORDER',
  ORDER_PAID: 'VIEW_ORDER',
  ORDER_CANCELLED: 'VIEW_ORDER',
  ORDER_COMPLETED: 'VIEW_ORDER',
  ORDER_PAYMENT_EXPIRING: 'VIEW_ORDER',
  ORDER_REFUND_SUCCESS: 'VIEW_ORDER',
  REPORT_RESOLVED: 'VIEW_REPORT',
  ACCOUNT_UNBANNED: null,
  SYSTEM_ANNOUNCEMENT: null,
}

function noticeAction(
  kind: string,
  action: ChatNoticeExtraDto['action'],
): NoticeAction | undefined {
  const type = NOTICE_ACTIONS[kind]
  if (!type || type !== action?.type || !action.text?.trim()) return
  const { text, targetId } = action
  if (type === 'VIEW_CAMPUS_AUTH' || type === 'VIEW_REAL_AUTH') return { type, text }
  if (targetId && Number.isSafeInteger(targetId) && targetId > 0) return { type, text, targetId }
}

function money(value?: number | null): string | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? '¥' + value.toFixed(2) : undefined
}

function paymentDeadline(value?: string | null): number | undefined {
  if (!value) return
  // 后端 LocalDateTime 使用北京时间，并可能附带超过毫秒精度的小数。
  const local = value.replace(/(\.\d{3})\d+/, '$1')
  const timestamp = Date.parse(/Z$|[+-]\d\d:\d\d$/.test(local) ? local : local + '+08:00')
  return Number.isFinite(timestamp) ? timestamp : undefined
}

export function noticeKey(dto: ChatMessageDto | NoticePreviewDto): string {
  return [dto.conversationId, dto.senderId, dto.clientMessageId].join(':')
}

export function toChatNotice(dto: ChatMessageDto | NoticePreviewDto): ChatNotice {
  const kind = dto.noticeType || ''
  const extra = dto.extra
  const level = extra?.level
  const notice: ChatNotice = {
    title: extra?.title?.trim() || '系统通知',
    level: level === 'SUCCESS' || level === 'WARNING' || level === 'ERROR' ? level : 'INFO',
  }
  if (!extra || !Object.hasOwn(NOTICE_ACTIONS, kind) || !NOTICE_ACTIONS[kind]) return notice
  const { item, status } = extra
  notice.action = noticeAction(kind, extra.action)
  notice.reason = extra.reason?.trim()
  if (item)
    notice.item = {
      title: item.title || '商品',
      image: mainItemImageUrl(item.coverUrl),
      price: money(item.price),
    }
  if (kind.startsWith('ORDER_')) {
    notice.orderNo = extra.orderNo || undefined
    notice.amount = money(extra.amount)
    notice.refund = kind === 'ORDER_REFUND_SUCCESS'
    notice.deadline = paymentDeadline(extra.paymentDeadlineAt)
  }
  if (kind === 'REPORT_RESOLVED')
    notice.reportResult =
      status === 'RESOLVED' ? '已处理' : status === 'REJECTED' ? '已驳回' : undefined
  return notice
}
