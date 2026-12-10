export interface UserProfileDto {
  id: number
  username: string | null
  nickname: string
  avatarUrl: string | null
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN'
  accountStatus: 'ACTIVE' | 'DISABLED' | 'BANNED'
  campusIdentityStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED' | null
  realIdentityStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED' | null
}

export interface UpdateUserProfileDto {
  username?: string
  nickname?: string
  avatarUrl?: string | null
}

export interface ChangePasswordDto {
  phone: string
  code: string
  newPassword: string
}
