import type { BrowseHistoryDto } from '@/api/history/history.dto'
import { itemImageUrl } from '@/shared/utils/item-image'
import type { HistoryGroup, HistoryRecord } from '../types/history.types'

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function historyDateKey(timestamp: number): string {
  return dateFormatter.format(timestamp)
}

export function historyTimeLabel(timestamp: number | null, now = Date.now()): string {
  if (timestamp === null) return ''
  const date = historyDateKey(timestamp)
  const time = timeFormatter.format(timestamp)
  if (date === historyDateKey(now)) return `${time} 浏览`
  if (date === historyDateKey(now - 86400000)) return `昨天 ${time}`
  return `${date} ${time}`
}

export function toHistoryRecord(dto: BrowseHistoryDto): HistoryRecord {
  return {
    id: dto.id,
    title: dto.title,
    condition: dto.conditionLevel,
    price: Number(dto.price),
    location: dto.meetupLocation,
    image: itemImageUrl(dto.imageUrls[0] || ''),
    viewedAt: null,
    status:
      dto.itemStatus === 'SOLD'
        ? 'sold'
        : dto.itemStatus === 'ON_SALE' && dto.auditStatus === 'APPROVED'
          ? 'on-sale'
          : 'unavailable',
    demo: false,
  }
}

export function groupHistory(records: readonly HistoryRecord[], now = Date.now()): HistoryGroup[] {
  const groups = new Map<string, HistoryGroup>()
  const today = historyDateKey(now)
  const yesterday = historyDateKey(now - 86400000)
  for (const record of records) {
    const key = record.viewedAt === null ? 'recent' : historyDateKey(record.viewedAt)
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        label:
          key === 'recent' ? '最近浏览' : key === today ? '今天' : key === yesterday ? '昨天' : key,
        records: [],
      }
      groups.set(key, group)
    }
    group.records.push(record)
  }
  return [...groups.values()]
}
