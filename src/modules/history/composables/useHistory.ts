import { computed, onScopeDispose, ref, watch } from 'vue'
import { historyApi } from '@/api/history/history.api'
import { useAuthStore } from '@/modules/auth'
import { DEMO_PRODUCTS, useDemoBrowsingStore } from '@/modules/market'
import { normalizeError } from '@/services/http/error'
import { createHistoryPreview } from '../data/demo-history'
import { groupHistory, toHistoryRecord } from '../model/history.mapper'
import type { HistoryRecord } from '../types/history.types'

export function useHistory() {
  const auth = useAuthStore()
  const browsing = useDemoBrowsingStore()
  const keyword = ref('')
  const accountRecords = ref<HistoryRecord[]>([])
  const loading = ref(false)
  const clearing = ref(false)
  const failure = ref('')
  const actionError = ref('')
  const feedback = ref('')
  const isDemo = computed(() => !auth.isAuthenticated)
  let revision = 0

  const records = computed<HistoryRecord[]>(() => {
    if (!isDemo.value) return accountRecords.value
    return browsing.historyIds.flatMap((id) => {
      const product = DEMO_PRODUCTS.find((entry) => entry.id === id)
      return product
        ? [
            {
              ...product,
              viewedAt: browsing.historyViewedAt[id] ?? null,
              status: product.id === 5 ? ('sold' as const) : ('on-sale' as const),
              demo: true,
            },
          ]
        : []
    })
  })
  const visibleRecords = computed(() => {
    const query = keyword.value.trim().toLocaleLowerCase()
    return records.value.filter((record) =>
      `${record.title} ${record.location}`.toLocaleLowerCase().includes(query),
    )
  })
  const groups = computed(() => groupHistory(visibleRecords.value))

  async function load(): Promise<void> {
    const current = ++revision
    accountRecords.value = []
    failure.value = ''
    actionError.value = ''
    feedback.value = ''
    clearing.value = false
    loading.value = false
    if (isDemo.value) {
      browsing.initializeHistoryPreview(createHistoryPreview())
      return
    }
    loading.value = true
    try {
      const items = await historyApi.list()
      if (current === revision) accountRecords.value = items.map(toHistoryRecord)
    } catch (error) {
      if (current === revision) failure.value = normalizeError(error).message
    } finally {
      if (current === revision) loading.value = false
    }
  }

  function remove(record: HistoryRecord): void {
    if (!isDemo.value || !record.demo) return
    browsing.removeVisit(record.id)
    feedback.value = `已删除「${record.title}」的示例浏览记录`
  }

  async function clear(): Promise<boolean> {
    if (loading.value || clearing.value || !records.value.length) return false
    actionError.value = ''
    feedback.value = ''
    if (isDemo.value) {
      browsing.clearHistory()
      feedback.value = '已清空全部示例浏览记录'
      return true
    }
    const current = revision
    clearing.value = true
    try {
      await historyApi.clear()
      if (current !== revision) return false
      accountRecords.value = []
      feedback.value = '已清空全部浏览历史'
      return true
    } catch (error) {
      if (current === revision) actionError.value = normalizeError(error).message
      return false
    } finally {
      if (current === revision) clearing.value = false
    }
  }

  watch(
    () => [auth.token, auth.user?.id, auth.isAuthenticated],
    () => void load(),
    {
      immediate: true,
      flush: 'sync',
    },
  )
  onScopeDispose(() => revision++)

  return {
    keyword,
    records,
    visibleRecords,
    groups,
    isDemo,
    loading,
    clearing,
    failure,
    actionError,
    feedback,
    load,
    remove,
    clear,
  }
}
