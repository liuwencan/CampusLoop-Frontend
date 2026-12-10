<script setup lang="ts">
import { computed } from 'vue'
import { Alert, Button } from 'ant-design-vue'
import type { PaymentState } from '../types/payment.types'

const props = defineProps<{ state: PaymentState; checking: boolean; error: string }>()
defineEmits<{ check: [] }>()
const title = computed(
  () =>
    ({
      idle: '订单尚未支付',
      opening: '正在打开支付页面',
      pending: '等待确认付款',
      paid: '支付成功',
      closed: '订单已关闭',
    })[props.state],
)
</script>

<template>
  <div class="payment-feedback">
    <Alert
      :type="state === 'paid' ? 'success' : state === 'closed' || error ? 'warning' : 'info'"
      :message="title"
      :description="
        error ||
        (state === 'pending'
          ? '请在新打开的支付宝沙箱页面完成支付，付款后可在此确认支付结果。'
          : undefined)
      "
      show-icon
    />
    <Button v-if="state === 'pending' || error" :loading="checking" @click="$emit('check')">
      我已支付，刷新结果
    </Button>
  </div>
</template>

<style scoped>
.payment-feedback {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  margin-block: 16px;
  text-align: left;
}
</style>
