import { request } from '@/services/http/client'
import type { ChangePasswordDto, UpdateUserProfileDto, UserProfileDto } from './user.dto'

const PROFILE_PATH = '/business/users/me'

export const userApi = {
  me: () => request<UserProfileDto>({ method: 'GET', url: PROFILE_PATH }),
  updateMe: (data: UpdateUserProfileDto) =>
    request<UserProfileDto>({ method: 'PATCH', url: PROFILE_PATH, data }),
  changePassword: (data: ChangePasswordDto) =>
    request<null>({ method: 'POST', url: `${PROFILE_PATH}/password`, data }),
  uploadFile: (file: File, bizType = 'avatar') => {
    const data = new FormData()
    data.append('file', file)
    data.append('bizType', bizType)
    return request<string>({
      method: 'POST',
      url: '/upload/file',
      data,
      // 由浏览器生成 multipart boundary，覆盖 HTTP 客户端的 JSON 默认值。
      headers: { 'Content-Type': undefined },
    })
  },
}
