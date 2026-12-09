import { request } from '@/services/http/client'
import type {
  LoginRequestDto,
  LoginResponseDto,
  PhoneCodeRequestDto,
  RegisterRequestDto,
} from './auth.dto'

/** 路径相对于 /api；只定义后端契约，不修改页面状态或弹出消息。 */
export const authApi = {
  sendPhoneCode: (data: PhoneCodeRequestDto) =>
    request<null>({ method: 'POST', url: '/business/auth/phone-code', data }),
  login: (data: LoginRequestDto) =>
    request<LoginResponseDto>({ method: 'POST', url: '/business/auth/login', data }),
  register: (data: RegisterRequestDto) =>
    request<null>({ method: 'POST', url: '/business/auth/register', data }),
  logout: () => request<null>({ method: 'POST', url: '/business/auth/logout' }),
}
