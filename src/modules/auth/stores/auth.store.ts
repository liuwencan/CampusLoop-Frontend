import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authApi } from '@/api/auth/auth.api'
import { userApi } from '@/api/user/user.api'
import type { UpdateUserProfileDto } from '@/api/user/user.dto'
import { tokenStorage } from '@/services/session/token-storage'
import { ApiError } from '@/services/http/error'
import { toCurrentUser } from '../model/auth.mapper'
import type { CurrentUser, LoginFormValues } from '../types/auth.types'

/** 全站共享的认证会话；表单内容和请求 loading 保留在页面 composable。 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(tokenStorage.read())
  const user = ref<CurrentUser | null>(null)
  const isAuthenticated = computed(() => Boolean(token.value && user.value))
  let restoration: Promise<void> | null = null

  function clearSession(): void {
    token.value = null
    user.value = null
    tokenStorage.write(null)
  }

  async function login(values: LoginFormValues): Promise<void> {
    const session = await authApi.login(values)
    token.value = session.token
    user.value = toCurrentUser(session.profile)
    tokenStorage.write(session.token)
  }

  /** 刷新后用 /users/me 验证令牌；临时网络故障不删除仍可能有效的会话。 */
  async function restoreSession(): Promise<void> {
    if (!token.value || user.value) return
    if (restoration) return restoration
    const restoringToken = token.value
    restoration = (async () => {
      try {
        const profile = await userApi.me()
        if (token.value === restoringToken) user.value = toCurrentUser(profile)
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.code === 'AUTH_NOT_LOGIN')
        ) {
          if (token.value === restoringToken) clearSession()
          return
        }
        throw error
      } finally {
        restoration = null
      }
    })()
    return restoration
  }

  async function logout(): Promise<void> {
    await authApi.logout()
    clearSession()
  }

  async function updateProfile(data: UpdateUserProfileDto): Promise<void> {
    const profile = await userApi.updateMe(data)
    user.value = toCurrentUser(profile)
  }

  return {
    token,
    user,
    isAuthenticated,
    login,
    restoreSession,
    logout,
    updateProfile,
    clearSession,
  }
})
