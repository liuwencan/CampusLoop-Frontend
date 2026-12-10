export type AuthMode = 'login' | 'register'
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED' | null

/** 前端领域模型，不将后端 DTO 直接交给页面展示。 */
export interface CurrentUser {
  id: number
  username: string | null
  displayName: string
  avatarUrl?: string | null
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN'
  accountStatus: 'ACTIVE' | 'DISABLED' | 'BANNED'
  campusVerification: VerificationStatus
  realVerification: VerificationStatus
}

export type LoginMethod = 'PHONE_CODE' | 'PHONE_PASSWORD' | 'USERNAME_PASSWORD'

export type LoginFormValues =
  | { loginMode: 'PHONE_CODE'; phone: string; code: string }
  | { loginMode: 'PHONE_PASSWORD'; phone: string; password: string }
  | { loginMode: 'USERNAME_PASSWORD'; username: string; password: string }

export interface RegisterFormValues {
  phone: string
  code: string
}

export interface PasswordChangeValues {
  phone: string
  code: string
  newPassword: string
}

export interface AuthFeedback {
  type: 'success' | 'error' | 'warning'
  message: string
}
