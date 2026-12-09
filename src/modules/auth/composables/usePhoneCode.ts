import { computed, onScopeDispose, ref, type Ref } from 'vue'
import { authApi } from '@/api/auth/auth.api'
import { normalizeError } from '@/services/http/error'
import { PHONE_CODE_COOLDOWN_SECONDS, PHONE_PATTERN } from '../validation/auth.rules'

/** 按手机号维护冷却时间；在父页面持有，切换表单/登录方式不会绕过同号冷却。 */
export function usePhoneCode(phone: Ref<string>) {
  const sending = ref(false)
  const now = ref(Date.now())
  const deadlines = ref<Record<string, number>>({})
  const remaining = computed(() =>
    Math.max(0, Math.ceil(((deadlines.value[phone.value] ?? 0) - now.value) / 1000)),
  )
  const canSend = computed(
    () => PHONE_PATTERN.test(phone.value) && remaining.value === 0 && !sending.value,
  )
  let timer: ReturnType<typeof setInterval> | undefined
  let disposed = false

  function startCooldown(target: string): void {
    if (disposed) return
    now.value = Date.now()
    deadlines.value[target] = now.value + PHONE_CODE_COOLDOWN_SECONDS * 1000
    if (timer) return
    // 使用绝对截止时间，浏览器后台暂停计时器后仍能正确恢复剩余时间。
    timer = setInterval(() => {
      now.value = Date.now()
      for (const [key, deadline] of Object.entries(deadlines.value)) {
        if (deadline <= now.value) delete deadlines.value[key]
      }
      if (!Object.keys(deadlines.value).length) {
        clearInterval(timer)
        timer = undefined
      }
    }, 250)
  }

  async function send(): Promise<boolean> {
    if (!canSend.value) return false
    const target = phone.value
    sending.value = true
    try {
      await authApi.sendPhoneCode({ phone: target })
      startCooldown(target)
      return true
    } catch (error) {
      const failure = normalizeError(error)
      // 服务端限流也启动冷却；网络/短信服务失败允许重试，不假装已发送。
      if (
        failure.status === 429 ||
        ['RATE_LIMITED', 'VERIFICATION_CODE_SEND_FREQUENTLY', 'AUTH-20000'].includes(failure.code)
      ) {
        startCooldown(target)
      }
      throw failure
    } finally {
      sending.value = false
    }
  }

  onScopeDispose(() => {
    disposed = true
    clearInterval(timer)
  })
  return { sending, remaining, canSend, send }
}
