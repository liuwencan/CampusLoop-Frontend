import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { useAuthStore } from '@/modules/auth'
import { useDemoBrowsingStore } from '@/modules/market'
import { historyApi } from '@/api/history/history.api'
import type { BrowseHistoryDto } from '@/api/history/history.dto'
import { ApiError } from '@/services/http/error'
import { useHistory } from './useHistory'

vi.mock('@/api/history/history.api', () => ({ historyApi: { list: vi.fn(), clear: vi.fn() } }))
const dto: BrowseHistoryDto = {
  id: 42,
  sellerId: 3,
  categoryId: 1,
  title: '真实键盘',
  description: '功能正常',
  price: 300,
  conditionLevel: '九五新',
  meetupLocation: '图书馆',
  contactVisibility: 'PARTICIPANTS',
  imageUrls: [],
  tradeMethod: 'MEETUP',
  auditStatus: 'APPROVED',
  itemStatus: 'ON_SALE',
}
let scope: EffectScope
let history: ReturnType<typeof useHistory>
let auth: ReturnType<typeof useAuthStore>
function start(authenticated = false): void {
  auth = useAuthStore()
  if (authenticated) {
    auth.token = 'session-a'
    auth.user = {
      id: 1,
      username: 'student',
      displayName: '同学',
      role: 'USER',
      accountStatus: 'ACTIVE',
      campusVerification: 'VERIFIED',
      realVerification: 'VERIFIED',
    }
  }
  scope = effectScope()
  history = scope.run(() => useHistory())!
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-07T07:00:00Z'))
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(historyApi.list).mockResolvedValue([dto])
  vi.mocked(historyApi.clear).mockResolvedValue(undefined)
})
afterEach(() => {
  scope?.stop()
  vi.useRealTimers()
})

describe('浏览历史', () => {
  it('示例按时间分组，搜索标题和地点，搜索后不改变总数', () => {
    start()
    expect(history.records.value).toHaveLength(5)
    expect(history.groups.value.map((group) => [group.label, group.records.length])).toEqual([
      ['今天', 3],
      ['昨天', 2],
    ])
    history.keyword.value = ' 相机 '
    expect(history.visibleRecords.value.map((record) => record.id)).toEqual([7])
    expect(history.records.value).toHaveLength(5)
    history.keyword.value = '白沙学园'
    expect(history.visibleRecords.value.map((record) => record.id)).toEqual([8])
    expect(historyApi.list).not.toHaveBeenCalled()
  })

  it('删除与清空在页面重新挂载后保持，下一次浏览会重新记录并去重', async () => {
    start()
    history.remove(history.records.value[0]!)
    scope.stop()
    start()
    expect(history.records.value.map((record) => record.id)).not.toContain(1)
    await history.clear()
    scope.stop()
    start()
    expect(history.records.value).toEqual([])
    const browsing = useDemoBrowsingStore()
    browsing.recordVisit(7)
    vi.setSystemTime(new Date('2026-12-07T07:01:00Z'))
    browsing.recordVisit(8)
    browsing.recordVisit(7)
    expect(history.records.value.map((record) => record.id)).toEqual([7, 8])
    expect(history.records.value[0]?.viewedAt).toBe(Date.now())
    expect(historyApi.clear).not.toHaveBeenCalled()
  })

  it('已有详情浏览记录时不自动混入初始示例', () => {
    useDemoBrowsingStore().recordVisit(2)
    start()
    expect(history.records.value.map((record) => record.id)).toEqual([2])
  })

  it('登录后加载真实历史，保留服务端排序，不编造浏览时间且不执行不存在的单条删除接口', async () => {
    vi.mocked(historyApi.list).mockResolvedValue([dto, { ...dto, id: 8, title: '较早的商品' }])
    start(true)
    await flushPromises()
    expect(history.isDemo.value).toBe(false)
    expect(history.records.value.map((record) => record.id)).toEqual([42, 8])
    expect(history.groups.value[0]?.label).toBe('最近浏览')
    expect(history.records.value[0]).toMatchObject({ demo: false, viewedAt: null })
    history.remove(history.records.value[0]!)
    expect(history.records.value).toHaveLength(2)
  })

  it('加载失败展示错误并支持重试，不回退为示例记录', async () => {
    vi.mocked(historyApi.list).mockRejectedValueOnce(new ApiError('网络异常', 'NETWORK_ERROR'))
    start(true)
    await flushPromises()
    expect(history.failure.value).toBe('网络异常')
    expect(history.records.value).toEqual([])
    await history.load()
    expect(history.failure.value).toBe('')
    expect(history.records.value[0]?.id).toBe(42)
  })

  it('清空失败保留记录，重试期间阻止重复提交，成功后才清空', async () => {
    start(true)
    await flushPromises()
    vi.mocked(historyApi.clear).mockRejectedValueOnce(new ApiError('清空失败', 'NETWORK_ERROR'))
    expect(await history.clear()).toBe(false)
    expect(history.records.value).toHaveLength(1)
    expect(history.actionError.value).toBe('清空失败')
    let finish!: () => void
    vi.mocked(historyApi.clear).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const request = history.clear()
    expect(await history.clear()).toBe(false)
    expect(history.records.value).toHaveLength(1)
    finish()
    expect(await request).toBe(true)
    expect(history.records.value).toEqual([])
    expect(historyApi.clear).toHaveBeenCalledTimes(2)
  })

  it('退出登录后忽略旧列表响应，账号历史与示例历史隔离', async () => {
    let finish!: (value: BrowseHistoryDto[]) => void
    vi.mocked(historyApi.list).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    start(true)
    auth.clearSession()
    finish([dto])
    await flushPromises()
    expect(history.isDemo.value).toBe(true)
    expect(history.records.value.some((record) => record.id === 42)).toBe(false)
    expect(history.loading.value).toBe(false)
  })

  it('迟到的清空响应不会删除新会话中的示例历史', async () => {
    start(true)
    await flushPromises()
    let finish!: () => void
    vi.mocked(historyApi.clear).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const request = history.clear()
    auth.clearSession()
    finish()
    expect(await request).toBe(false)
    expect(history.records.value).toHaveLength(5)
  })
})
