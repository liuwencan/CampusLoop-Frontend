import type { Rule } from 'ant-design-vue/es/form'
import type { LoginMethod } from '../types/auth.types'

// 与后端 DTO 一致；手机、验证码使用文本输入保留前导零，密码不做 trim。
export const PHONE_PATTERN = /^1[3-9]\d{9}$/
export const CODE_PATTERN = /^\d{6}$/
export const PHONE_CODE_COOLDOWN_SECONDS = 60
export const AUTH_LIMITS = {
  usernameMin: 3,
  usernameMax: 64,
  passwordMin: 8,
  passwordMax: 72,
} as const

const phoneRules: Rule[] = [
  { required: true, message: '请输入手机号。', trigger: 'blur' },
  { pattern: PHONE_PATTERN, message: '请输入有效的中国大陆 11 位手机号。', trigger: 'blur' },
]
const codeRules: Rule[] = [
  { required: true, message: '请输入短信验证码。', trigger: 'blur' },
  { pattern: CODE_PATTERN, message: '验证码需为 6 位数字。', trigger: 'blur' },
]
const passwordRules: Rule[] = [
  { required: true, whitespace: true, message: '请输入密码。', trigger: 'blur' },
  {
    min: AUTH_LIMITS.passwordMin,
    max: AUTH_LIMITS.passwordMax,
    message: '密码长度需为 8–72 位字符。',
    trigger: 'blur',
  },
]

export const registerRules: Record<string, Rule[]> = { phone: phoneRules, code: codeRules }
export const passwordChangeRules: Record<string, Rule[]> = {
  phone: phoneRules,
  code: codeRules,
  newPassword: passwordRules,
}

/** 仅校验当前方式，隐藏字段不参与校验或请求。 */
export function getLoginRules(method: LoginMethod): Record<string, Rule[]> {
  if (method === 'PHONE_CODE') return registerRules
  if (method === 'PHONE_PASSWORD') return { phone: phoneRules, password: passwordRules }
  return {
    username: [
      { required: true, whitespace: true, message: '请输入用户名。', trigger: 'blur' },
      {
        min: AUTH_LIMITS.usernameMin,
        max: AUTH_LIMITS.usernameMax,
        message: '用户名长度需为 3–64 位字符。',
        trigger: 'blur',
      },
    ],
    password: passwordRules,
  }
}
