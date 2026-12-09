import type { VerificationStatus } from '../types/auth.types'

export function verificationLabel(status: VerificationStatus): string {
  const labels = { PENDING: '待审核', VERIFIED: '已认证', REJECTED: '未通过', REVOKED: '已撤销' }
  return status ? labels[status] : '未认证'
}
