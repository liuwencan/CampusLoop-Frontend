import { describe, expect, it } from 'vitest'
import { groupHistory, historyTimeLabel } from './history.mapper'
import type { HistoryRecord } from '../types/history.types'

const record: HistoryRecord = {
  id: 1,
  title: '键盘',
  condition: '九九新',
  price: 300,
  location: '图书馆',
  image: '',
  viewedAt: null,
  status: 'on-sale',
  demo: true,
}

describe('浏览时间展示', () => {
  it('在上海时区跨日、跨月分组，旧记录保留实际日期，未知时间不伪造', () => {
    const now = Date.parse('2026-12-01T00:10:00+08:00')
    const today = { ...record, viewedAt: Date.parse('2026-12-01T00:05:00+08:00') }
    const yesterday = { ...record, id: 2, viewedAt: Date.parse('2026-11-30T23:59:00+08:00') }
    const older = { ...record, id: 3, viewedAt: Date.parse('2026-11-29T10:20:00+08:00') }
    expect(
      groupHistory([today, yesterday, older, record], now).map((group) => group.label),
    ).toEqual(['今天', '昨天', '2026-11-29', '最近浏览'])
    expect(historyTimeLabel(today.viewedAt, now)).toBe('00:05 浏览')
    expect(historyTimeLabel(yesterday.viewedAt, now)).toBe('昨天 23:59')
    expect(historyTimeLabel(older.viewedAt, now)).toBe('2026-11-29 10:20')
    expect(historyTimeLabel(null, now)).toBe('')
  })
})
