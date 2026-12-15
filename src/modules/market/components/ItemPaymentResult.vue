<script setup lang="ts">
import { Button } from 'ant-design-vue'
import type { CreatedOrder } from '@/modules/market/types/detail.types'
import { PaymentFeedback, type PaymentState } from '@/modules/payment'
import { ROUTE_NAMES } from '@/shared/constants/routes'

defineProps<{
  order: CreatedOrder
  paymentState: PaymentState
  paymentLoading: boolean
  checkingPayment: boolean
  paymentError: string
}>()
defineEmits<{ pay: []; checkPayment: [] }>()
</script>

<template>
  <section class="payment-result" aria-live="polite">
    <h2>订单已创建</h2>
    <p>订单号：{{ order.number }}</p>
    <p>应付金额：¥{{ order.price.toFixed(2) }}</p>
    <p v-if="paymentState !== 'paid' && paymentState !== 'closed'">
      支付截止：{{ order.deadline }}
    </p>
    <PaymentFeedback
      :state="paymentState"
      :checking="checkingPayment"
      :error="paymentError"
      @check="$emit('checkPayment')"
    />
    <div class="result-actions">
      <RouterLink :to="{ name: ROUTE_NAMES.orderDetail, params: { id: order.id } }"
        >查看订单</RouterLink
      >
      <Button
        v-if="paymentState !== 'paid' && paymentState !== 'closed'"
        type="primary"
        :loading="paymentLoading"
        :disabled="checkingPayment"
        @click="$emit('pay')"
        >继续支付</Button
      >
    </div>
  </section>
</template>

<style scoped>
.payment-result {
  max-width: 560px;
  margin: 0 auto;
  overflow-wrap: anywhere;
}
h2 {
  margin-bottom: 16px;
  font-size: 20px;
}
p {
  line-height: 1.9;
  color: var(--color-text-secondary);
}
.result-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 20px;
}
</style>
