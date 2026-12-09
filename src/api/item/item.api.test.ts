import { afterEach, describe, expect, it, vi } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { configureHttpAuth, httpClient } from '@/services/http/client'
import { itemApi } from './item.api'

const mock = new MockAdapter(httpClient)
afterEach(() => mock.reset())

describe('商品发布接口契约', () => {
  it('公开商品列表发送后端分页查询参数并保留分页元数据', async () => {
    mock.onGet('/business/items').reply((config) => {
      expect(config.params).toEqual({
        keyword: '键盘',
        categoryId: 6,
        minPrice: 10,
        maxPrice: 500,
        conditionLevel: '九九新',
        sortBy: 'priceAsc',
        pageNo: 2,
        pageSize: 8,
      })
      return [
        200,
        {
          success: true,
          data: [{ id: 42, mainImageUrl: '/community/avatar/main.png' }],
          pageNo: 2,
          totalCount: 9,
          pageSize: 8,
          totalPage: 2,
        },
      ]
    })
    await expect(
      itemApi.list({
        keyword: '键盘',
        categoryId: 6,
        minPrice: 10,
        maxPrice: 500,
        conditionLevel: '九九新',
        sortBy: 'priceAsc',
        pageNo: 2,
        pageSize: 8,
      }),
    ).resolves.toMatchObject({ totalCount: 9, totalPage: 2 })
  })
  it('本人列表使用独立接口，不借用公开在售列表', async () => {
    const controller = new AbortController()
    mock.onGet('/business/users/me/items').reply((config) => {
      expect(config.signal).toBe(controller.signal)
      return [200, { success: true, data: [] }]
    })
    expect(await itemApi.mine(controller.signal)).toEqual([])
  })

  it('下架使用 take-off，重新上架携带完整 JSON 内容，编辑使用 PATCH', async () => {
    mock.onPost('/business/items/42/take-off').reply(200, { success: true, data: null })
    await itemApi.takeOff(42)
    const payload = {
      categoryId: 1,
      title: '键盘',
      description: '功能正常',
      price: 360,
      conditionLevel: '九九新',
      meetupLocation: '图书馆',
      contactVisibility: 'PARTICIPANTS' as const,
      imageUrls: ['items/keyboard.png'],
    }
    mock.onPost('/business/items/42/relist').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual(payload)
      return [200, { success: true, data: { ...payload, id: 42, auditStatus: 'PENDING' } }]
    })
    expect(await itemApi.relist(42, payload)).toMatchObject({ auditStatus: 'PENDING' })
    mock.onPatch('/business/items/42').reply(200, { success: true, data: { ...payload, id: 42 } })
    expect(await itemApi.update(42, payload)).toMatchObject({ id: 42 })
  })
  it('详情使用真实商品编号及带取消信号的公开接口', async () => {
    const controller = new AbortController()
    mock.onGet('/business/items/42').reply((config) => {
      expect(config.signal).toBe(controller.signal)
      return [
        200,
        {
          success: true,
          data: {
            id: 42,
            sellerId: 3,
            categoryId: 20,
            title: '键盘',
            description: '成色良好',
            price: 360,
            conditionLevel: '九九新',
            meetupLocation: '图书馆',
            contactVisibility: 'PARTICIPANTS',
            imageUrls: ['items/keyboard.png'],
            tradeMethod: 'MEETUP',
            auditStatus: 'APPROVED',
            itemStatus: 'ON_SALE',
          },
        },
      ]
    })
    expect(await itemApi.detail(42, controller.signal)).toMatchObject({ id: 42, sellerId: 3 })
  })

  it('分类接口解包并保留后端分类 ID', async () => {
    mock.onGet('/business/categories').reply(200, {
      success: true,
      data: [{ id: 20, name: '摄影影音', sortOrder: 1, enabled: true }],
    })
    expect(await itemApi.categories()).toEqual([
      { id: 20, name: '摄影影音', sortOrder: 1, enabled: true },
    ])
  })

  it('上传使用 files multipart 字段、携带认证并支持取消', async () => {
    configureHttpAuth({ getToken: () => 'upload-session', onUnauthorized: vi.fn() })
    const file = new File(['image'], 'camera.png', { type: 'image/png' })
    const controller = new AbortController()
    mock.onPost('/business/items').reply((config) => {
      expect(config.data).toBeInstanceOf(FormData)
      expect((config.data as FormData).get('files')).toBe(file)
      expect(config.headers?.Authorization).toBe('Bearer upload-session')
      expect(config.headers?.['Content-Type']).not.toBe('application/json')
      expect(config.signal).toBe(controller.signal)
      return [200, { success: true, data: { urls: ['items/camera.png'] } }]
    })
    expect(await itemApi.uploadImage(file, controller.signal, vi.fn())).toEqual({
      urls: ['items/camera.png'],
    })
  })

  it('创建使用 JSON，请求失败保留统一后端业务错误', async () => {
    mock.onPost('/business/items').reply((config) => {
      expect(config.headers?.['Content-Type']).toBe('application/json')
      expect(JSON.parse(config.data as string)).toMatchObject({
        categoryId: 20,
        imageUrls: ['items/camera.png'],
      })
      return [
        403,
        {
          success: false,
          errorCode: 'AUTH_VERIFICATION_REQUIRED',
          message: '请先完成认证',
          data: null,
        },
      ]
    })
    await expect(
      itemApi.create({
        categoryId: 20,
        title: '相机',
        description: '功能正常',
        price: 100,
        conditionLevel: '九九新',
        meetupLocation: '图书馆',
        contactVisibility: 'PARTICIPANTS',
        imageUrls: ['items/camera.png'],
      }),
    ).rejects.toMatchObject({ code: 'AUTH_VERIFICATION_REQUIRED', message: '请先完成认证' })
  })
})
