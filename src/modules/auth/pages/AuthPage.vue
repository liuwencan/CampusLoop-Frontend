<script setup lang="ts">
import { Alert, Segmented } from 'ant-design-vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import LoginForm from '../components/LoginForm.vue'
import RegisterForm from '../components/RegisterForm.vue'
import AgreementNotice from '../components/AgreementNotice.vue'
import { useAuthForm } from '../composables/useAuthForm'
import type { AuthMode } from '../types/auth.types'

const {
  mode,
  loading,
  agreed,
  phone,
  loginMethod,
  sending,
  remaining,
  canSend,
  feedback,
  switchMode,
  login,
  register,
  sendCode,
  clearFeedback,
} = useAuthForm()
const modeOptions = [
  { label: '登录', value: 'login' },
  { label: '注册', value: 'register' },
]
</script>

<template>
  <AuthLayout>
    <!-- 页面仅组合认证模块组件，路由决定当前模式，刷新和浏览器后退仍保持一致。 -->
    <div class="auth-content">
      <header class="welcome">
        <h2>{{ mode === 'login' ? '欢迎来到循物' : '注册循物账号' }}</h2>
        <p>
          {{
            mode === 'login'
              ? '登录账号，继续你的校园好物之旅。'
              : '手机号验证后，即可开启校园闲置循环。'
          }}
        </p>
      </header>
      <Segmented
        :value="mode"
        :options="modeOptions"
        :disabled="loading || sending"
        block
        aria-label="登录或注册切换"
        @change="switchMode($event as AuthMode)"
      />
      <div v-if="feedback" role="alert" aria-live="polite">
        <Alert :type="feedback.type" :message="feedback.message" show-icon />
      </div>
      <LoginForm
        v-if="mode === 'login'"
        v-model:phone="phone"
        v-model:method="loginMethod"
        :loading="loading"
        :sending="sending"
        :remaining="remaining"
        :can-send="canSend"
        @submit="login"
        @send-code="sendCode"
        @method-change="clearFeedback"
      />
      <RegisterForm
        v-else
        v-model:phone="phone"
        :loading="loading"
        :disabled="!agreed"
        :sending="sending"
        :remaining="remaining"
        :can-send="canSend"
        @submit="register"
        @send-code="sendCode"
      />
      <AgreementNotice v-model="agreed" :disabled="loading || sending" />
    </div>
  </AuthLayout>
</template>

<style scoped>
.auth-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.welcome h2 {
  font-family: var(--font-heading);
  font-size: 24px;
  font-weight: 600;
  line-height: 32px;
  letter-spacing: -0.2px;
}
.welcome p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 22px;
}
:deep(.ant-segmented) {
  padding: 4px;
  border: 1px solid var(--color-border-soft);
  background: var(--color-surface-low);
  border-radius: var(--radius-control);
}
:deep(.ant-segmented-item-label) {
  min-height: 36px;
  line-height: 36px;
  font-size: 14px;
  font-weight: 500;
}
:deep(.ant-segmented-item-selected) {
  box-shadow: none;
}
</style>
