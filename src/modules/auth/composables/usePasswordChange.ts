import { computed, reactive, ref, toRef, watch } from 'vue'
import { userApi } from '@/api/user/user.api'
import { normalizeError } from '@/services/http/error'
import { useAuthStore } from '../stores/auth.store'
import { usePhoneCode } from './usePhoneCode'
import type { AuthFeedback, PasswordChangeValues } from '../types/auth.types'

export function usePasswordChange() {
  const auth = useAuthStore()
  const values = reactive<PasswordChangeValues>({ newPassword: '', phone: '', code: '' })
  const submitting = ref(false)
  const feedback = ref<AuthFeedback | null>(null)
  const { sending, remaining, canSend, send } = usePhoneCode(toRef(values, 'phone'))
  const busy = computed(() => submitting.value || sending.value)

  watch(
    () => values.phone,
    () => {
      values.code = ''
      feedback.value = null
    },
  )

  async function sendCode(): Promise<void> {
    if (busy.value || !canSend.value) return
    values.code = ''
    feedback.value = null
    try {
      if (await send())
        feedback.value = { type: 'success', message: '验证码已发送，1 分钟内有效。' }
    } catch (error) {
      feedback.value = { type: 'error', message: normalizeError(error).message }
    }
  }

  async function submit(): Promise<boolean> {
    if (busy.value) return false
    submitting.value = true
    feedback.value = null
    try {
      await userApi.changePassword({
        phone: values.phone,
        code: values.code,
        newPassword: values.newPassword,
      })
      auth.clearSession()
      reset()
      return true
    } catch (error) {
      const failure = normalizeError(error)
      const codeConsumed = ['AUTH_FORBIDDEN', 'RESOURCE_CONFLICT'].includes(failure.code)
      values.code = ''
      feedback.value = {
        type: 'error',
        message: codeConsumed ? `${failure.message} 请重新获取验证码后重试。` : failure.message,
      }
      return false
    } finally {
      submitting.value = false
    }
  }

  function reset(): void {
    values.newPassword = ''
    values.phone = ''
    values.code = ''
    feedback.value = null
  }

  return {
    values,
    submitting,
    sending,
    remaining,
    canSend,
    busy,
    feedback,
    sendCode,
    submit,
    reset,
  }
}
