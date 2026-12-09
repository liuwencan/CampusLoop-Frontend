import { request } from '@/services/http/client'
import type {
  CampusIdentityDto,
  RealIdentityDto,
  SubmitManualCampusVerificationDto,
  SubmitRealIdentityDto,
} from './identity.dto'

export const identityApi = {
  campusStatus: () =>
    request<CampusIdentityDto>({ method: 'GET', url: '/business/identity/campus' }),
  submitCampusManual: (data: SubmitManualCampusVerificationDto) =>
    request<CampusIdentityDto>({ method: 'POST', url: '/business/identity/campus/manual', data }),
  realStatus: () => request<RealIdentityDto>({ method: 'GET', url: '/business/identity/real' }),
  submitReal: (data: SubmitRealIdentityDto) =>
    request<RealIdentityDto>({ method: 'POST', url: '/business/identity/real', data }),
}
