import type { UserProfileDto } from '@/api/user/user.dto'
import type { CurrentUser } from '../types/auth.types'

/** 在领域边界转换后端字段，避免页面随 DTO 命名变化而一起修改。 */
export function toCurrentUser(profile: UserProfileDto): CurrentUser {
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.nickname,
    avatarUrl: profile.avatarUrl,
    role: profile.role,
    accountStatus: profile.accountStatus,
    campusVerification: profile.campusIdentityStatus,
    realVerification: profile.realIdentityStatus,
  }
}
