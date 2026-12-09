import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authApi } from '@/api/auth/auth.api'
import { normalizeError } from '@/services/http/error'
import { safeRedirect } from '@/router/redirect'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useAuthStore } from '../stores/auth.store'
import { usePhoneCode } from './usePhoneCode'
import type {
  AuthFeedback,
  AuthMode,
  LoginMethod,
  LoginFormValues,
  RegisterFormValues,
} from '../types/auth.types'

/** 编排提交与反馈，表单展示和布局均不关心 HTTP 或后端响应结构。 */
export function useAuthForm() {
  const route = useRoute()
  const router = useRouter()
  const auth = useAuthStore()
  const mode = computed<AuthMode>(() =>
    route.name === ROUTE_NAMES.register ? 'register' : 'login',
  )
  const loading = ref(false)
  const agreed = ref(false)
  const phone = ref('')
  const loginMethod = ref<LoginMethod>('PHONE_CODE')
  const { sending, remaining, canSend, send } = usePhoneCode(phone)
  const feedback = ref<AuthFeedback | null>(
    route.query.reason === 'expired'
      ? { type: 'warning', message: '请先登录，或重新登录以继续访问。' }
      : route.query.reason === 'connection'
        ? { type: 'error', message: '暂时无法验证登录状态，请检查网络后重试。' }
        : null,
  )

  watch(phone, () => {
    feedback.value = null
  })

  async function switchMode(next: AuthMode): Promise<void> {
    if (loading.value || sending.value || mode.value === next) return
    feedback.value = null
    await router.replace({
      name: next === 'login' ? ROUTE_NAMES.login : ROUTE_NAMES.register,
      query: { redirect: route.query.redirect },
    })
  }

  function canSubmit(): boolean {
    if (loading.value || sending.value) return false
    if (mode.value === 'register' && !agreed.value) {
      feedback.value = { type: 'warning', message: '请先阅读并同意用户协议与隐私条款。' }
      return false
    }
    loading.value = true
    feedback.value = null
    return true
  }

  async function login(values: LoginFormValues): Promise<void> {
    if (!canSubmit()) return
    try {
      await auth.login(values)
      await router.replace(safeRedirect(route.query.redirect, router))
    } catch (error) {
      feedback.value = { type: 'error', message: normalizeError(error).message }
    } finally {
      loading.value = false
    }
  }

  async function register(values: RegisterFormValues): Promise<void> {
    if (!canSubmit()) return
    try {
      await authApi.register(values)
      phone.value = values.phone
      loginMethod.value = 'PHONE_CODE'
      await router.replace({ name: ROUTE_NAMES.login, query: { redirect: route.query.redirect } })
      feedback.value = {
        type: 'success',
        message: '注册成功！请重新获取短信验证码登录，刚才的验证码已使用。',
      }
    } catch (error) {
      const failure = normalizeError(error)
      feedback.value = {
        type: 'error',
        message:
          failure.code === 'USER_ALREADY_EXISTS'
            ? '该手机号已注册，请切换到登录，重新获取验证码后登录。'
            : failure.message,
      }
    } finally {
      loading.value = false
    }
  }

  async function sendCode(): Promise<void> {
    if (loading.value || !canSend.value) return
    feedback.value = null
    try {
      if (await send())
        feedback.value = { type: 'success', message: '验证码已发送，1 分钟内有效。' }
    } catch (error) {
      feedback.value = { type: 'error', message: normalizeError(error).message }
    }
  }

  function clearFeedback(): void {
    feedback.value = null
  }

  return {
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
  }
}
