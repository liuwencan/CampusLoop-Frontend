import type { Rule } from 'ant-design-vue/es/form'
import type { CampusVerificationValues } from '../types/verification.types'

export const CAMPUS_VERIFICATION_LIMITS = {
  studentNumber: 512,
  realName: 100,
  schoolName: 128,
  campusName: 128,
} as const

export const CAMPUS_VERIFICATION_RULES: Record<keyof CampusVerificationValues, Rule[]> = {
  studentNumber: [
    { required: true, whitespace: true, message: '请输入学号。' },
    { max: CAMPUS_VERIFICATION_LIMITS.studentNumber, message: '学号不能超过 512 个字符。' },
  ],
  realName: [
    { required: true, whitespace: true, message: '请输入姓名。' },
    { max: CAMPUS_VERIFICATION_LIMITS.realName, message: '姓名不能超过 100 个字符。' },
  ],
  schoolName: [
    { required: true, whitespace: true, message: '请输入学校名称。' },
    { max: CAMPUS_VERIFICATION_LIMITS.schoolName, message: '学校名称不能超过 128 个字符。' },
  ],
  campusName: [
    { required: true, whitespace: true, message: '请输入校区名称。' },
    { max: CAMPUS_VERIFICATION_LIMITS.campusName, message: '校区名称不能超过 128 个字符。' },
  ],
}
