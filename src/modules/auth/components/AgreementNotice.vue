<script setup lang="ts">
import { ref } from 'vue'
import { Alert, Checkbox, Modal } from 'ant-design-vue'

defineProps<{ disabled: boolean }>()
const agreed = defineModel<boolean>({ required: true })
const activePolicy = ref<'用户协议' | '隐私条款' | null>(null)
</script>

<template>
  <div class="agreement">
    <Checkbox
      v-model:checked="agreed"
      :disabled="disabled"
      aria-label="我已阅读并同意用户协议与隐私条款"
    />
    <span
      >我已阅读并同意<button type="button" class="policy-link" @click="activePolicy = '用户协议'">
        《用户协议》</button
      >与<button type="button" class="policy-link" @click="activePolicy = '隐私条款'">
        《隐私条款》
      </button></span
    >
  </div>
  <Modal
    :open="activePolicy !== null"
    :title="activePolicy || ''"
    :footer="null"
    @cancel="activePolicy = null"
  >
    <Alert
      type="info"
      show-icon
      message="正式条款尚未发布"
      description="当前页面用于开发与联调。平台尚未提供正式协议和隐私文本，请勿将此提示视作正式条款。正式开放注册前需发布完整文本。"
    />
  </Modal>
</template>

<style scoped>
.agreement {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  gap: 8px;
  padding-top: 20px;
  border-top: 1px solid var(--color-surface-container);
  font-size: 13px;
  color: var(--color-text-secondary);
}
.policy-link {
  display: inline;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  cursor: pointer;
  font-size: inherit;
}
.policy-link:hover {
  text-decoration: underline;
}
</style>
