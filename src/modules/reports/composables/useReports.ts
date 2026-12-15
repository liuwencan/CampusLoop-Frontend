import { onActivated, onDeactivated, onScopeDispose, ref, watch } from 'vue'
import { reportApi } from '@/api/report/report.api'
import { useAuthStore } from '@/modules/auth'
import { normalizeError } from '@/services/http/error'
import { toReportRecord, type ReportFilter, type ReportRecord } from '../model/report.mapper'

export const REPORT_PAGE_SIZE = 20

export function useReports() {
  const auth = useAuthStore()
  const active = ref(true)
  const filter = ref<ReportFilter>('ALL')
  const page = ref(1)
  const total = ref(0)
  const records = ref<ReportRecord[]>([])
  const loading = ref(false)
  const failure = ref('')
  const expandedId = ref<number | null>(null)
  const detailLoading = ref(false)
  const detailFailure = ref('')
  let listRequest: AbortController | undefined
  let detailRequest: AbortController | undefined

  function collapse() {
    detailRequest?.abort()
    expandedId.value = null
    detailLoading.value = false
    detailFailure.value = ''
  }

  async function load() {
    listRequest?.abort()
    collapse()
    records.value = []
    total.value = 0
    failure.value = ''
    loading.value = false
    if (!active.value || !auth.isAuthenticated) return
    const controller = new AbortController()
    listRequest = controller
    loading.value = true
    try {
      const result = await reportApi.list(
        {
          pageNo: page.value,
          pageSize: REPORT_PAGE_SIZE,
          ...(filter.value === 'ALL' ? {} : { status: filter.value }),
        },
        controller.signal,
      )
      if (controller.signal.aborted) return
      if (page.value > 1 && !result.data.length) {
        page.value = Math.max(1, result.totalPage)
        return
      }
      records.value = result.data.map(toReportRecord)
      total.value = result.totalCount
    } catch (error) {
      if (!controller.signal.aborted) failure.value = normalizeError(error).message
    } finally {
      if (!controller.signal.aborted) loading.value = false
    }
  }

  async function expand(id: number) {
    collapse()
    expandedId.value = id
    const controller = new AbortController()
    detailRequest = controller
    detailLoading.value = true
    try {
      const report = await reportApi.detail(id, controller.signal)
      if (controller.signal.aborted) return
      records.value = records.value.map((row) => (row.id === id ? toReportRecord(report) : row))
    } catch (error) {
      if (!controller.signal.aborted) detailFailure.value = normalizeError(error).message
    } finally {
      if (!controller.signal.aborted) detailLoading.value = false
    }
  }

  function selectFilter(value: ReportFilter) {
    filter.value = value
    page.value = 1
  }

  onActivated(() => {
    active.value = true
  })
  onDeactivated(() => {
    active.value = false
  })
  watch([() => auth.token, () => auth.user?.id], () => selectFilter('ALL'))
  watch([active, filter, page, () => auth.token, () => auth.user?.id], load, { immediate: true })
  onScopeDispose(() => {
    listRequest?.abort()
    detailRequest?.abort()
  })

  return {
    filter,
    page,
    total,
    records,
    loading,
    failure,
    expandedId,
    detailLoading,
    detailFailure,
    selectFilter,
    load,
    expand,
    collapse,
  }
}
