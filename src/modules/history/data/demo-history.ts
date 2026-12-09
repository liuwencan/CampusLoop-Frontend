import { historyDateKey } from '../model/history.mapper'

/** 初始示例只提供商品 ID 和时间，商品信息始终来自市场的公共模型。 */
export function createHistoryPreview(now = Date.now()): { id: number; viewedAt: number }[] {
  const today = historyDateKey(now)
  const yesterday = historyDateKey(now - 24 * 60 * 60 * 1000)
  return [
    { id: 1, viewedAt: Date.parse(`${today}T14:28:00+08:00`) },
    { id: 7, viewedAt: Date.parse(`${today}T11:05:00+08:00`) },
    { id: 8, viewedAt: Date.parse(`${today}T09:42:00+08:00`) },
    { id: 4, viewedAt: Date.parse(`${yesterday}T21:16:00+08:00`) },
    { id: 5, viewedAt: Date.parse(`${yesterday}T16:30:00+08:00`) },
  ]
}
