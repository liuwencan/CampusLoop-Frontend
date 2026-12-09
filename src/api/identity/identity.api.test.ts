import { afterEach, describe, expect, it } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { httpClient } from '@/services/http/client'
import { identityApi } from './identity.api'

const mock = new MockAdapter(httpClient)
afterEach(() => mock.reset())

describe('身份认证接口契约', () => {
  it('查询双认证状态并提交后端支持的申请字段', async () => {
    mock.onGet('/business/identity/campus').reply(200, {
      success: true,
      data: {
        status: 'REJECTED',
        method: 'MANUAL',
        maskedEmail: null,
        reviewReason: '请补充学籍信息',
      },
    })
    mock.onGet('/business/identity/real').reply(200, {
      success: true,
      data: { status: null, maskedIdNumber: null, reviewReason: null },
    })
    expect(await identityApi.campusStatus()).toMatchObject({ status: 'REJECTED' })
    expect(await identityApi.realStatus()).toMatchObject({ status: null })

    mock.onPost('/business/identity/campus/manual').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({
        evidenceDescription: '紫金港校区，在读学生',
        materialUrl: null,
      })
      return [200, { success: true, data: { status: 'PENDING', method: 'MANUAL' } }]
    })
    mock.onPost('/business/identity/real').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({
        realName: '张同学',
        idNumber: '11010120000101123X',
      })
      return [
        200,
        { success: true, data: { status: 'PENDING', maskedIdNumber: '**************123X' } },
      ]
    })
    expect(
      await identityApi.submitCampusManual({
        evidenceDescription: '紫金港校区，在读学生',
        materialUrl: null,
      }),
    ).toMatchObject({ status: 'PENDING' })
    expect(
      await identityApi.submitReal({ realName: '张同学', idNumber: '11010120000101123X' }),
    ).toMatchObject({
      maskedIdNumber: '**************123X',
    })
  })
})
