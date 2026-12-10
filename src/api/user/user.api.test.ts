import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { configureHttpAuth, httpClient } from '@/services/http/client'
import { userApi } from './user.api'

const mock = new MockAdapter(httpClient)

beforeEach(() => {
  configureHttpAuth({ getToken: () => 'profile-session', onUnauthorized: vi.fn() })
})

afterEach(() => mock.reset())

describe('个人资料接口契约', () => {
  it('修改密码发送手机号、验证码和新密码，并携带当前令牌', async () => {
    const payload = { phone: '13800138000', code: '012345', newPassword: ' NewPassword456 ' }
    mock.onPost('/business/users/me/password').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual(payload)
      expect(config.headers?.Authorization).toBe('Bearer profile-session')
      return [200, { success: true, data: null }]
    })
    await expect(userApi.changePassword(payload)).resolves.toBeNull()
  })
  it('上传头像使用通用文件接口、avatar 业务类型和当前令牌', async () => {
    const file = new File(['avatar'], 'avatar.png', { type: 'image/png' })
    mock.onPost('/upload/file').reply((config) => {
      expect(config.data).toBeInstanceOf(FormData)
      const form = config.data as FormData
      expect(form.get('file')).toBe(file)
      expect(form.get('bizType')).toBe('avatar')
      expect(config.headers?.Authorization).toBe('Bearer profile-session')
      expect(config.headers?.['Content-Type']).not.toBe('application/json')
      return [200, { success: true, data: 'http://localhost:9000/campusloop/avatar/a.png' }]
    })

    await expect(userApi.uploadFile(file)).resolves.toBe(
      'http://localhost:9000/campusloop/avatar/a.png',
    )
  })

  it('更新个人资料使用 PATCH 并返回最新资料', async () => {
    const payload = {
      username: 'student001',
      nickname: '循物同学',
      avatarUrl: 'http://localhost:9000/campusloop/avatar/a.png',
    }
    mock.onPatch('/business/users/me').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual(payload)
      expect(config.headers?.Authorization).toBe('Bearer profile-session')
      return [200, { success: true, data: { id: 42, ...payload } }]
    })

    await expect(userApi.updateMe(payload)).resolves.toMatchObject(payload)
  })
})
