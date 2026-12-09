<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  Button,
  Form,
  FormItem,
  Input,
  InputPassword,
  Tabs,
  TabPane,
  type FormInstance,
} from 'ant-design-vue'
import PhoneCodeFields from './PhoneCodeFields.vue'
import { AUTH_LIMITS, getLoginRules } from '../validation/auth.rules'
import type { LoginFormValues, LoginMethod } from '../types/auth.types'

defineProps<{ loading: boolean; sending: boolean; remaining: number; canSend: boolean }>()
const phone = defineModel<string>('phone', { required: true })
const method = defineModel<LoginMethod>('method', { required: true })
const emit = defineEmits<{ submit: [values: LoginFormValues]; sendCode: []; methodChange: [] }>()
const form = ref<FormInstance>()
const values = reactive({ username: '', password: '', code: '' })
const model = computed(() => ({ ...values, phone: phone.value }))
const rules = computed(() => getLoginRules(method.value))

watch([method, phone], () => {
  // 切换方式或手机号后不复用旧验证码/密码，并清除上一种方式的校验错误。
  values.code = ''
  values.password = ''
  form.value?.clearValidate()
})

function changeMethod(key: string | number): void {
  method.value = key as LoginMethod
  emit('methodChange')
}

function submit(): void {
  // 明确构造每种请求，隐藏字段和空字符串均不会泄漏到其他模式。
  if (method.value === 'PHONE_CODE')
    emit('submit', { loginMode: 'PHONE_CODE', phone: phone.value, code: values.code })
  else if (method.value === 'PHONE_PASSWORD')
    emit('submit', { loginMode: 'PHONE_PASSWORD', phone: phone.value, password: values.password })
  else
    emit('submit', {
      loginMode: 'USERNAME_PASSWORD',
      username: values.username.trim(),
      password: values.password,
    })
}
</script>

<template>
  <div>
    <Tabs
      :active-key="method"
      class="login-methods"
      size="small"
      :tab-bar-gutter="20"
      @change="changeMethod"
    >
      <TabPane key="PHONE_CODE" tab="短信登录" :disabled="loading || sending" />
      <TabPane key="PHONE_PASSWORD" tab="手机密码登录" :disabled="loading || sending" />
      <TabPane key="USERNAME_PASSWORD" tab="用户名登录" :disabled="loading || sending" />
    </Tabs>
    <Form
      ref="form"
      class="auth-form"
      name="login"
      layout="vertical"
      :model="model"
      :rules="rules"
      :required-mark="false"
      :disabled="loading || sending"
      @finish="submit"
    >
      <PhoneCodeFields
        v-if="method === 'PHONE_CODE'"
        v-model:phone="phone"
        v-model:code="values.code"
        :disabled="loading"
        :sending="sending"
        :remaining="remaining"
        :can-send="canSend"
        @send-code="emit('sendCode')"
      />
      <template v-else>
        <FormItem v-if="method === 'PHONE_PASSWORD'" label="手机号" name="phone"
          ><Input
            v-model:value="phone"
            type="tel"
            inputmode="numeric"
            autocomplete="tel-national"
            :maxlength="11"
            placeholder="请输入中国大陆 11 位手机号"
        /></FormItem>
        <FormItem v-else label="用户名" name="username"
          ><Input
            v-model:value="values.username"
            autocomplete="username"
            :maxlength="AUTH_LIMITS.usernameMax"
            placeholder="请输入已设置的用户名"
        /></FormItem>
        <FormItem label="密码" name="password"
          ><InputPassword
            v-model:value="values.password"
            autocomplete="current-password"
            :maxlength="AUTH_LIMITS.passwordMax"
            placeholder="请输入 8–72 位密码"
        /></FormItem>
      </template>
      <FormItem class="submit-item"
        ><Button
          type="primary"
          html-type="submit"
          block
          :loading="loading"
          :disabled="loading || sending"
          >{{ loading ? '登录中…' : '登录' }}</Button
        ></FormItem
      >
    </Form>
  </div>
</template>

<style scoped>
.login-methods :deep(.ant-tabs-nav) {
  margin-bottom: 20px;
}
.login-methods :deep(.ant-tabs-tab) {
  padding-top: 0;
  padding-bottom: 12px;
}
</style>
