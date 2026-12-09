import type { UserProfileDto } from '@/api/user/user.dto'

/** 判别联合禁止不同登录方式的参数混用；只发送当前方式要求的字段。 */
export type LoginRequestDto =
  | { loginMode: 'PHONE_CODE'; phone: string; code: string }
  | { loginMode: 'PHONE_PASSWORD'; phone: string; password: string }
  | { loginMode: 'USERNAME_PASSWORD'; username: string; password: string }

export interface PhoneCodeRequestDto {
  phone: string
}

export interface RegisterRequestDto extends PhoneCodeRequestDto {
  code: string
}

/** 登录返回令牌和用户资料；注册成功不会自动创建登录会话。 */
export interface LoginResponseDto {
  userId: number
  token: string
  profile: UserProfileDto
}
