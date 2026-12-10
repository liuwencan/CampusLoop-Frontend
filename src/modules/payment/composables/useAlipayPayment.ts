import { onScopeDispose, ref, watch } from 'vue'
import { paymentApi } from '@/api/payment/payment.api'
import type { OrderDto } from '@/api/order/order.dto'
import { useAuthStore } from '@/modules/auth'
import { ApiError, normalizeError } from '@/services/http/error'
import { openPaymentWindow, type PaymentWindow } from '../services/payment-window'
import type { PaymentState } from '../types/payment.types'

const POLL_INTERVAL = 4000

export function useAlipayPayment(onUpdate?: (order: OrderDto) => void) {
  const auth = useAuthStore()
  const paymentState = ref<PaymentState>('idle')
  const paymentLoading = ref(false)
  const checkingPayment = ref(false)
  const paymentError = ref('')
  let orderId: number | null = null
  let paymentWindow: PaymentWindow | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller = new AbortController()

  function stopPolling(): void {
    clearTimeout(timer)
    timer = undefined
  }
  function resetPayment(): void {
    stopPolling()
    controller.abort()
    controller = new AbortController()
    orderId = null
    paymentWindow = undefined
    paymentState.value = 'idle'
    paymentLoading.value = false
    checkingPayment.value = false
    paymentError.value = ''
  }
  function scheduleCheck(): void {
    stopPolling()
    if (paymentState.value === 'pending' && paymentWindow && !paymentWindow.closed) {
      timer = setTimeout(() => void refreshPayment(), POLL_INTERVAL)
    }
  }
  async function refreshPayment(): Promise<void> {
    if (!orderId || checkingPayment.value || paymentLoading.value) return
    stopPolling()
    checkingPayment.value = true
    paymentError.value = ''
    const signal = controller.signal
    const currentId = orderId
    try {
      const result = await paymentApi.status(currentId, signal)
      if (signal.aborted) return
      if (result.id !== currentId)
        throw new ApiError('支付状态与当前订单不匹配。', 'INVALID_RESPONSE')
      paymentState.value =
        result.orderStatus === 'CLOSED' || result.refundStatus === 'SUCCESS'
          ? 'closed'
          : result.paymentStatus === 'PAID'
            ? 'paid'
            : 'pending'
      onUpdate?.(result)
      scheduleCheck()
    } catch (error) {
      if (!signal.aborted) paymentError.value = `暂未确认支付结果：${normalizeError(error).message}`
    } finally {
      if (!signal.aborted) checkingPayment.value = false
    }
  }
  async function startPayment(id: number, reservedWindow?: PaymentWindow): Promise<void> {
    if (
      paymentLoading.value ||
      checkingPayment.value ||
      paymentState.value === 'paid' ||
      paymentState.value === 'closed'
    ) {
      reservedWindow?.close()
      return
    }
    if (
      orderId === id &&
      paymentState.value === 'pending' &&
      paymentWindow &&
      !paymentWindow.closed
    ) {
      reservedWindow?.close()
      paymentWindow.focus()
      await refreshPayment()
      return
    }
    stopPolling()
    paymentError.value = ''
    paymentLoading.value = true
    paymentState.value = 'opening'
    orderId = id
    const signal = controller.signal
    let popup: PaymentWindow | undefined
    try {
      popup = reservedWindow ?? openPaymentWindow()
      const page = await paymentApi.page(id, signal)
      if (signal.aborted) {
        popup.close()
        return
      }
      if (page.orderId !== id || !page.formHtml?.trim()) {
        throw new ApiError('支付页面无效，请重试。', 'INVALID_RESPONSE')
      }
      popup.render(page.formHtml)
      paymentWindow = popup
      paymentState.value = 'pending'
      scheduleCheck()
    } catch (error) {
      popup?.close()
      if (!signal.aborted) {
        paymentState.value = 'idle'
        paymentError.value = normalizeError(error).message
      }
    } finally {
      if (!signal.aborted) paymentLoading.value = false
    }
  }
  watch(() => auth.token, resetPayment, { flush: 'sync' })
  onScopeDispose(resetPayment)
  return {
    paymentState,
    paymentLoading,
    checkingPayment,
    paymentError,
    startPayment,
    refreshPayment,
    resetPayment,
  }
}
