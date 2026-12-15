<script setup lang="ts">
import { computed, ref } from 'vue'
import { Alert, Input, Modal } from 'ant-design-vue'

const props = defineProps<{
  amount: string
  previousReason?: string | null
  submitting: boolean
  failure: string
}>()
const emit = defineEmits<{ submit: [reason: string]; cancel: [] }>()
const MAX_REASON_LENGTH = 256
const reason = ref(props.previousReason || '')
const valid = computed(
  () => reason.value.trim().length > 0 && reason.value.length <= MAX_REASON_LENGTH,
)

function submit(): void {
  if (valid.value && !props.submitting) emit('submit', reason.value.trim())
}
</script>

<template>
  <Modal
    open
    centered
    :title="previousReason ? '重试退款' : '申请退款'"
    ok-text="确认全额退款"
    cancel-text="暂不退款"
    :confirm-loading="submitting"
    :ok-button-props="{ disabled: !valid }"
    :cancel-button-props="{ disabled: submitting }"
    :closable="!submitting"
    :mask-closable="false"
    :keyboard="!submitting"
    @ok="submit"
    @cancel="emit('cancel')"
  >
    <div class="refund-form">
      <p>
        支付宝沙箱将原路退回 <strong>¥{{ amount }}</strong
        >，无需卖家审核。退款成功后订单将自动关闭。
      </p>
      <label for="refund-reason">{{ previousReason ? '原退款原因' : '退款原因（必填）' }}</label>
      <Input.TextArea
        id="refund-reason"
        v-model:value="reason"
        :rows="3"
        :maxlength="MAX_REASON_LENGTH"
        :readonly="!!previousReason"
        :disabled="submitting"
        show-count
        placeholder="请填写退款原因"
      />
      <Alert v-if="failure" type="error" show-icon :message="failure" />
    </div>
  </Modal>
</template>

<style scoped>
.refund-form {
  display: grid;
  gap: 10px;
  padding-block: 8px;
}
.refund-form strong {
  color: var(--color-primary);
  font-family: var(--font-mono);
}
</style>
