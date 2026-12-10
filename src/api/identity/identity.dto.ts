export type IdentityStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED' | null

export interface CampusIdentityDto {
  status: IdentityStatus
  studentNumber: string | null
  realName: string | null
  schoolName: string | null
  campusName: string | null
  reviewReason: string | null
}

export interface RealIdentityDto {
  status: IdentityStatus
  maskedIdNumber: string | null
  reviewReason: string | null
}

export interface SubmitCampusVerificationDto {
  studentNumber: string
  realName: string
  schoolName: string
  campusName: string
}

export interface SubmitRealIdentityDto {
  realName: string
  idNumber: string
}
