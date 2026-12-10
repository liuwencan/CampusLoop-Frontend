<script setup lang="ts">
import { ref, watch } from 'vue'
import { Alert, Button, Form, FormItem, Input, Modal } from 'ant-design-vue'
import type { FormInstance } from 'ant-design-vue'
import PhoneCodeFields from './PhoneCodeFields.vue'
import { usePasswordChange } from '../composables/usePasswordChange'
import { AUTH_LIMITS, passwordChangeRules } from '../validation/auth.rules'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; changed: [] }>()
const form = ref<FormInstance>()
const { values, submitting, sending, remaining, canSend, busy, feedback, sendCode, submit, reset } =
  usePasswordChange()

watch(
  () => props.open,
  () => {
    reset()
    form.value?.clearValidate()
  },
)

async function save(): Promise<void> {
  if (busy.value) return
  try {
    await form.value?.validate()
  } catch {
    return
  }
  if (await submit()) emit('changed')
}

function close(): void {
  if (busy.value) return
  reset()
  emit('close')
}
</script>

<template>
  <Modal
    :open="open"
    title="修改密码"
    centered
    :width="520"
    :closable="!busy"
    :mask-closable="!busy"
    :keyboard="!busy"
    @cancel="close"
  >
    <Form
      ref="form"
      class="password-form"
      :model="values"
      :rules="passwordChangeRules"
      layout="vertical"
      @finish="save"
    >
      <FormItem label="新密码" name="newPassword">
        <Input.Password
          v-model:value="values.newPassword"
          :maxlength="AUTH_LIMITS.passwordMax"
          autocomplete="new-password"
          :disabled="busy"
          placeholder="请输入 8–72 位新密码"
        />
      </FormItem>
      <PhoneCodeFields
        v-model:phone="values.phone"
        v-model:code="values.code"
        :disabled="submitting"
        :sending="sending"
        :remaining="remaining"
        :can-send="canSend"
        @send-code="sendCode"
      />
      <Alert
        v-if="feedback"
        :type="feedback.type"
        :message="feedback.message"
        show-icon
        role="status"
      />
    </Form>
    <template #footer>
      <Button :disabled="busy" @click="close">取消</Button>
      <Button type="primary" :loading="submitting" :disabled="sending" @click="save"
        >修改密码</Button
      >
    </template>
  </Modal>
</template>

<style scoped>
.password-form {
  padding-top: 16px;
}
</style>
