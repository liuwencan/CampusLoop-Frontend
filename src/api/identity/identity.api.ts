import { request } from '@/services/http/client'
import type {
  CampusIdentityDto,
  RealIdentityDto,
  SubmitCampusVerificationDto,
  SubmitRealIdentityDto,
} from './identity.dto'

export const identityApi = {
  campusStatus: () =>
    request<CampusIdentityDto>({ method: 'GET', url: '/business/identity/campus' }),
  submitCampus: (data: SubmitCampusVerificationDto) =>
    request<CampusIdentityDto>({ method: 'POST', url: '/business/identity/campus', data }),
  realStatus: () => request<RealIdentityDto>({ method: 'GET', url: '/business/identity/real' }),
  submitReal: (data: SubmitRealIdentityDto) =>
    request<RealIdentityDto>({ method: 'POST', url: '/business/identity/real', data }),
}
