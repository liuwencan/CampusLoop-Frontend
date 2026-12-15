import { onScopeDispose, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { itemApi } from '@/api/item/item.api'
import { orderApi } from '@/api/order/order.api'
import { reportApi } from '@/api/report/report.api'
import { useAuthStore } from '@/modules/auth'
import { toMyListing } from '@/modules/market'
import { toReportRecord } from '@/modules/reports'
import { normalizeError } from '@/services/http/error'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import type { NoticeAction } from '../types/chat.types'

export function useNoticeActions() {
  const router = useRouter()
  const auth = useAuthStore()
  const verification = ref<'campus' | 'real' | null>(null)
  const listing = ref<ReturnType<typeof toMyListing> | null>(null)
  const report = ref<ReturnType<typeof toReportRecord> | null>(null)
  const opening = ref<NoticeAction | null>(null)
  let request: AbortController | undefined

  function reset() {
    request?.abort()
    opening.value = null
    verification.value = null
    listing.value = null
    report.value = null
  }
  watch([() => auth.token, () => auth.user?.id, () => router.currentRoute.value.fullPath], reset)
  onScopeDispose(reset)

  async function openNotice(action: NoticeAction) {
    if (opening.value) return
    const controller = new AbortController()
    request = controller
    const { signal } = controller
    opening.value = action
    try {
      switch (action.type) {
        case 'VIEW_CAMPUS_AUTH':
        case 'VIEW_REAL_AUTH':
          verification.value = action.type === 'VIEW_CAMPUS_AUTH' ? 'campus' : 'real'
          break
        case 'VIEW_MY_ITEM':
        case 'EDIT_ITEM': {
          const item = await itemApi.mineDetail(action.targetId, signal)
          if (signal.aborted) return
          if (action.type === 'EDIT_ITEM' && item.status === 'REJECTED') {
            await router.push({ name: ROUTE_NAMES.itemEdit, params: { id: action.targetId } })
            return
          }
          if (action.type === 'EDIT_ITEM') message.info('商品状态已变化，请查看最新信息。')
          listing.value = toMyListing(item)
          break
        }
        case 'VIEW_ORDER':
          await orderApi.detail(action.targetId)
          if (!signal.aborted)
            await router.push({ name: ROUTE_NAMES.orderDetail, params: { id: action.targetId } })
          break
        case 'VIEW_REPORT': {
          const detail = await reportApi.detail(action.targetId, signal)
          if (!signal.aborted) report.value = toReportRecord(detail)
          break
        }
      }
    } catch (error) {
      if (!signal.aborted) message.error(normalizeError(error).message)
    } finally {
      if (!signal.aborted) opening.value = null
    }
  }
  return { verification, listing, report, opening, openNotice }
}
