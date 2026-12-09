export type IdentityStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVOKED' | null

export interface CampusIdentityDto {
  status: IdentityStatus
  method: 'MANUAL' | 'EMAIL' | null
  maskedEmail: string | null
  reviewReason: string | null
}

export interface RealIdentityDto {
  status: IdentityStatus
  maskedIdNumber: string | null
  reviewReason: string | null
}

export interface SubmitManualCampusVerificationDto {
  evidenceDescription: string
  materialUrl: string | null
}

export interface SubmitRealIdentityDto {
  realName: string
  idNumber: string
}
