<script setup lang="ts">
import { reactive, watch } from 'vue'
import { Button, Form, FormItem } from 'ant-design-vue'
import PhoneCodeFields from './PhoneCodeFields.vue'
import { registerRules } from '../validation/auth.rules'
import type { RegisterFormValues } from '../types/auth.types'

defineProps<{
  loading: boolean
  disabled: boolean
  sending: boolean
  remaining: number
  canSend: boolean
}>()
const phone = defineModel<string>('phone', { required: true })
const emit = defineEmits<{ submit: [values: RegisterFormValues]; sendCode: [] }>()
const values = reactive({ code: '' })
watch(phone, () => {
  values.code = ''
})

function submit(): void {
  emit('submit', { phone: phone.value, code: values.code })
}
</script>

<template>
  <Form
    class="auth-form"
    name="register"
    layout="vertical"
    :model="{ phone, code: values.code }"
    :rules="registerRules"
    :required-mark="false"
    :disabled="loading || sending"
    @finish="submit"
  >
    <PhoneCodeFields
      v-model:phone="phone"
      v-model:code="values.code"
      :disabled="loading"
      :sending="sending"
      :remaining="remaining"
      :can-send="canSend"
      @send-code="emit('sendCode')"
    />
    <p class="registration-note">使用手机号注册，昵称与头像将自动生成。</p>
    <FormItem class="submit-item"
      ><Button
        type="primary"
        html-type="submit"
        block
        :loading="loading"
        :disabled="disabled || loading || sending"
        >{{ loading ? '注册中…' : '确认注册' }}</Button
      ></FormItem
    >
  </Form>
</template>

<style scoped>
.registration-note {
  margin-bottom: 16px;
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 20px;
}
</style>
