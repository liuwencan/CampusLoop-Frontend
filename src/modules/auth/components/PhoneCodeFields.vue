<script setup lang="ts">
import { Button, FormItem, Input } from 'ant-design-vue'

defineProps<{ disabled: boolean; sending: boolean; remaining: number; canSend: boolean }>()
const phone = defineModel<string>('phone', { required: true })
const code = defineModel<string>('code', { required: true })
const emit = defineEmits<{ sendCode: [] }>()

function requestCode(): void {
  code.value = ''
  emit('sendCode')
}
</script>

<template>
  <!-- 登录和注册共用字段和发送入口；验证码请求及冷却由父页面统一编排。 -->
  <FormItem label="手机号" name="phone">
    <Input
      v-model:value="phone"
      type="tel"
      inputmode="numeric"
      autocomplete="tel-national"
      :maxlength="11"
      :disabled="disabled || sending"
      placeholder="请输入中国大陆 11 位手机号"
    >
      <template #prefix><span class="dialing-code">+86</span></template>
    </Input>
  </FormItem>
  <FormItem label="短信验证码" name="code" extra="验证码 1 分钟内有效，请及时填写。">
    <div class="code-row">
      <Input
        v-model:value="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        :maxlength="6"
        :disabled="disabled || sending"
        placeholder="请输入 6 位验证码"
      />
      <Button
        class="send-code"
        html-type="button"
        :loading="sending"
        :disabled="disabled || !canSend"
        @click="requestCode"
        >{{ sending ? '发送中' : remaining > 0 ? `${remaining} 秒后重发` : '获取验证码' }}</Button
      >
    </div>
  </FormItem>
</template>

<style scoped>
.dialing-code {
  padding-right: 10px;
  margin-right: 8px;
  border-right: 1px solid var(--color-border-soft);
  color: var(--color-text-secondary);
}
.code-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.code-row > .ant-input {
  min-width: 0;
  flex: 1;
}
.code-row .send-code {
  flex: 0 0 126px;
  margin-top: 0;
  padding-inline: 10px;
}
@media (max-width: 380px) {
  .code-row {
    gap: 8px;
  }
  .code-row .send-code {
    flex-basis: 112px;
    font-size: 13px;
  }
}
</style>
