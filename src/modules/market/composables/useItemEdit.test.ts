import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { itemApi } from '@/api/item/item.api'
import type { MyItemDto } from '@/api/item/item.dto'
import { ApiError } from '@/services/http/error'
import { useItemEdit } from './useItemEdit'

vi.mock('@/api/item/item.api', () => ({
  itemApi: { mineDetail: vi.fn(), categories: vi.fn(), update: vi.fn() },
}))
const dto: MyItemDto = {
  id: 42,
  sellerId: 1,
  categoryId: 7,
  title: '校园键盘',
  description: '功能正常',
  price: 120,
  conditionLevel: '九成新',
  meetupLocation: '图书馆',
  imageUrls: ['https://example.com/old.png'],
  tradeMethod: 'MEETUP',
  status: 'ON_SALE',
}
let wrapper: VueWrapper
let editor: ReturnType<typeof useItemEdit>
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(itemApi.mineDetail).mockResolvedValue(dto)
  vi.mocked(itemApi.categories).mockResolvedValue([
    { id: 7, name: '数码', enabled: true, sortOrder: 1 },
  ])
  vi.mocked(itemApi.update).mockResolvedValue({ ...dto, status: 'PENDING_REVIEW' })
  wrapper = mount(
    defineComponent({
      setup() {
        editor = useItemEdit('42')
        return () => null
      },
    }),
  )
})
afterEach(() => wrapper.unmount())

describe('本人商品编辑', () => {
  it.each(['ON_SALE', 'OFF_SHELF', 'REJECTED'] as const)(
    '%s 商品回填原信息，保留旧图片并重新提交审核',
    async (status) => {
      vi.mocked(itemApi.mineDetail).mockResolvedValue({ ...dto, status })
      await editor.load()
      expect(editor.loaded.value).toBe(true)
      expect(editor.form.title).toBe(dto.title)
      editor.form.title = ' 修改后的键盘 '
      expect(await editor.save()).toBe(true)
      expect(itemApi.update).toHaveBeenCalledWith(42, {
        categoryId: 7,
        title: '修改后的键盘',
        description: dto.description,
        price: 120,
        conditionLevel: dto.conditionLevel,
        meetupLocation: dto.meetupLocation,
        imageUrls: dto.imageUrls,
      })
    },
  )
  it.each(['PENDING_REVIEW', 'SOLD'] as const)('%s 商品不能编辑和提交', async (status) => {
    vi.mocked(itemApi.mineDetail).mockResolvedValue({ ...dto, status })
    await editor.load()
    expect(editor.loaded.value).toBe(false)
    expect(await editor.save()).toBe(false)
    expect(itemApi.update).not.toHaveBeenCalled()
  })
  it('加载失败不展示示例资料、不允许保存，支持重试', async () => {
    vi.mocked(itemApi.mineDetail).mockRejectedValueOnce(
      new ApiError('商品不存在', 'RESOURCE_NOT_FOUND', 404),
    )
    await editor.load()
    expect(editor.form.title).toBe('')
    expect(editor.loaded.value).toBe(false)
    expect(await editor.save()).toBe(false)
    expect(itemApi.update).not.toHaveBeenCalled()
    await editor.load()
    expect(editor.loaded.value).toBe(true)
  })
  it('提交失败保留修改，并阻止重复提交', async () => {
    await editor.load()
    let reject!: (error: Error) => void
    vi.mocked(itemApi.update).mockImplementation(
      () =>
        new Promise((_, fail) => {
          reject = fail
        }),
    )
    editor.form.title = '保留修改'
    const saving = editor.save()
    expect(await editor.save()).toBe(false)
    reject(new ApiError('商品有进行中的订单', 'ITEM_STATE_CONFLICT'))
    expect(await saving).toBe(false)
    expect(editor.saved.value).toBe(false)
    expect(editor.form.title).toBe('保留修改')
    expect(editor.failure.value).toContain('进行中的订单')
    expect(itemApi.update).toHaveBeenCalledTimes(1)
  })
})
