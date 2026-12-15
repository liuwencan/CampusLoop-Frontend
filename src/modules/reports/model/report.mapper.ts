import type { ReportDto, ReportStatusDto } from '@/api/report/report.dto'

export const TARGET_LABELS = { ITEM: '商品', USER: '用户', ORDER: '订单' }
export type ReportTarget = keyof typeof TARGET_LABELS
const REPORT_STATES = {
  PENDING: { label: '待处理', color: 'warning' },
  RESOLVED: { label: '已处理', color: 'success' },
  REJECTED: { label: '已驳回', color: 'error' },
} as const

export type ReportFilter = 'ALL' | ReportStatusDto
export const REPORT_FILTERS = [
  { value: 'ALL', label: '全部' },
  { value: 'PENDING', label: REPORT_STATES.PENDING.label },
  { value: 'RESOLVED', label: REPORT_STATES.RESOLVED.label },
  { value: 'REJECTED', label: REPORT_STATES.REJECTED.label },
] as const

function formatTime(value: string): string {
  return value.replace('T', ' ').slice(0, 19)
}

export function toReportRecord(dto: ReportDto) {
  return {
    id: dto.id,
    target: TARGET_LABELS[dto.targetType] + ' #' + dto.targetId,
    reason: dto.reason,
    state: REPORT_STATES[dto.status],
    submitted: formatTime(dto.createdAt),
    handled: dto.handledAt ? formatTime(dto.handledAt) : '',
    result:
      dto.status === 'PENDING'
        ? '等待管理员处理'
        : dto.handleReason?.trim() || '管理员未填写处理意见',
  }
}

export type ReportRecord = ReturnType<typeof toReportRecord>
