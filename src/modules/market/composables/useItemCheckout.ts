import { ref, watch, type Ref } from 'vue'
import { orderApi } from '@/api/order/order.api'
import { useAuthStore } from '@/modules/auth'
import type { CreatedOrder } from '@/modules/market/types/detail.types'
import { normalizeError } from '@/services/http/error'
import { openPaymentWindow, useAlipayPayment, type PaymentWindow } from '@/modules/payment'
import { usePurchaseItem } from './usePurchaseItem'

export function useItemCheckout(id: Ref<string>, demo: Ref<boolean>) {
  const auth = useAuthStore()
  const product = usePurchaseItem(id, demo)
  const { item, purchaseBlock } = product
  const actionError = ref('')
  const location = ref('')
  const submitting = ref(false)
  const createdOrder = ref<CreatedOrder | null>(null)
  const payment = useAlipayPayment()

  watch(
    item,
    (current) => {
      location.value = current?.location ?? ''
      actionError.value = ''
      createdOrder.value = null
      payment.resetPayment()
    },
    { immediate: true },
  )
  watch(
    () => auth.token,
    () => {
      createdOrder.value = null
    },
    { flush: 'sync' },
  )

  async function submitOrder(): Promise<void> {
    if (
      !item.value ||
      item.value.demo ||
      purchaseBlock.value ||
      submitting.value ||
      createdOrder.value
    )
      return
    actionError.value = ''
    const meetupLocation = location.value.trim()
    if (!meetupLocation || meetupLocation.length > 255) {
      actionError.value = '请填写 1–255 字的校内面交地点。'
      return
    }
    submitting.value = true
    const currentItem = item.value
    const currentToken = auth.token
    let popup: PaymentWindow | undefined
    try {
      popup = openPaymentWindow()
      const result = await orderApi.create(currentItem.id, {
        meetupLocation,
      })
      if (item.value !== currentItem || auth.token !== currentToken) {
        popup.close()
        return
      }
      createdOrder.value = {
        id: result.id,
        number: result.orderNo,
        price: Number(result.orderAmount),
        deadline: result.paymentDeadlineAt.replace('T', ' '),
      }
      await payment.startPayment(result.id, popup)
    } catch (error) {
      popup?.close()
      if (item.value === currentItem && auth.token === currentToken)
        actionError.value = normalizeError(error).message
    } finally {
      submitting.value = false
    }
  }

  function retryPayment(): void {
    if (createdOrder.value && auth.isAuthenticated) void payment.startPayment(createdOrder.value.id)
  }

  return {
    ...product,
    actionError,
    location,
    submitting,
    createdOrder,
    submitOrder,
    retryPayment,
    ...payment,
  }
}
