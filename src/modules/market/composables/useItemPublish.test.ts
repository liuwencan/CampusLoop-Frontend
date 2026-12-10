import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { useAuthStore } from '@/modules/auth'
import { itemApi } from '@/api/item/item.api'
import type { ItemDetailDto } from '@/api/item/item.dto'
import { ApiError } from '@/services/http/error'
import { useItemPublish } from './useItemPublish'

vi.mock('@/api/item/item.api', () => ({
  itemApi: { categories: vi.fn(), uploadImage: vi.fn(), create: vi.fn() },
}))

let wrapper: VueWrapper
let publisher: ReturnType<typeof useItemPublish>
let auth: ReturnType<typeof useAuthStore>
const category = { id: 7, name: '数码设备', enabled: true, sortOrder: 10 }
const png = (name = 'camera.png') => new File(['image'], name, { type: 'image/png' })
const result: ItemDetailDto = {
  id: 42,
  sellerId: 1,
  categoryId: 7,
  title: '微单相机',
  description: '功能正常，包含原装配件',
  price: 150,
  conditionLevel: '九九新',
  meetupLocation: '图书馆大厅',
  imageUrls: ['items/camera.png'],
  tradeMethod: 'MEETUP',
  status: 'PENDING_REVIEW',
}

beforeEach(() => {
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:preview'),
    revokeObjectURL: vi.fn(),
  })
  const pinia = createPinia()
  auth = useAuthStore(pinia)
  auth.token = 'test-session'
  auth.user = {
    id: 1,
    username: 'student',
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: 'VERIFIED',
    realVerification: 'VERIFIED',
  }
  vi.mocked(itemApi.categories).mockResolvedValue([category])
  vi.mocked(itemApi.uploadImage).mockResolvedValue({ urls: ['items/camera.png'] })
  vi.mocked(itemApi.create).mockResolvedValue(result)
  wrapper = mount(
    defineComponent({
      setup() {
        publisher = useItemPublish()
        return () => null
      },
    }),
    {
      global: { plugins: [pinia] },
    },
  )
})

afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
})

async function prepareValidItem(): Promise<void> {
  await publisher.loadCategories()
  Object.assign(publisher.form, {
    title: ' 微单相机 ',
    categoryId: 7,
    condition: '九九新',
    price: 150,
    location: ' 图书馆大厅 ',
    description: ' 功能正常，包含原装配件 ',
  })
  publisher.addImages([png()])
  await flushPromises()
}

describe('闲置发布流程', () => {
  it.each(['guest', 'campus-pending', 'real-pending', 'banned'])(
    '%s 状态不能上传或提交',
    async (state) => {
      if (state === 'guest') auth.clearSession()
      if (state === 'campus-pending' && auth.user) auth.user.campusVerification = 'PENDING'
      if (state === 'real-pending' && auth.user) auth.user.realVerification = null
      if (state === 'banned' && auth.user) auth.user.accountStatus = 'BANNED'
      publisher.addImages([png()])
      await publisher.submit()
      expect(publisher.eligible.value).toBe(false)
      expect(itemApi.uploadImage).not.toHaveBeenCalled()
      expect(itemApi.create).not.toHaveBeenCalled()
      expect(publisher.failure.value).toContain('认证')
    },
  )

  it('分类使用后端 ID，失败后可重试，不使用虚构分类', async () => {
    vi.mocked(itemApi.categories).mockRejectedValueOnce(new ApiError('分类不可用', 'NETWORK_ERROR'))
    await publisher.loadCategories()
    expect(publisher.categoryError.value).toBe('分类不可用')
    expect(publisher.categories.value).toEqual([])
    vi.mocked(itemApi.categories).mockResolvedValue([
      category,
      { ...category, id: 8, enabled: false },
    ])
    await publisher.loadCategories()
    expect(publisher.categories.value).toEqual([{ value: 7, label: '数码设备' }])
    expect(publisher.categoryError.value).toBe('')
  })

  it('拒绝错误类型、空图与超大文件，并限制为 12 张', async () => {
    publisher.addImages([
      new File(['text'], 'notes.txt', { type: 'text/plain' }),
      new File(['image'], 'fake.gif', { type: 'image/png' }),
      new File([], 'empty.png', { type: 'image/png' }),
      new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' }),
    ])
    expect(publisher.images.value).toHaveLength(0)
    expect(publisher.imageError.value).toContain('10 MB')
    publisher.addImages(Array.from({ length: 13 }, (_, index) => png(`${index}.png`)))
    await flushPromises()
    expect(publisher.images.value).toHaveLength(12)
    expect(itemApi.uploadImage).toHaveBeenCalledTimes(12)
    expect(publisher.imageError.value).toContain('最多上传 12 张')
  })

  it('展示真实进度，失败保留预览，重试后可提交', async () => {
    vi.mocked(itemApi.uploadImage).mockImplementationOnce(async (_file, _signal, progress) => {
      progress(68)
      throw new ApiError('存储不可用', 'IMAGE_STORAGE_UNAVAILABLE')
    })
    publisher.addImages([png()])
    await flushPromises()
    const image = publisher.images.value[0]!
    expect(image).toMatchObject({
      status: 'error',
      progress: 68,
      error: '存储不可用',
      previewUrl: 'blob:preview',
      url: '',
    })
    await publisher.submit()
    expect(itemApi.create).not.toHaveBeenCalled()
    await publisher.uploadImage(image)
    expect(image).toMatchObject({ status: 'done', progress: 100, url: 'items/camera.png' })
  })

  it('删除上传中的图片会取消请求，离开后释放所有本地预览', async () => {
    let signal: AbortSignal | undefined
    vi.mocked(itemApi.uploadImage).mockImplementationOnce((_file, requestSignal) => {
      signal = requestSignal
      return new Promise(() => {})
    })
    publisher.addImages([png()])
    publisher.removeImage(publisher.images.value[0]!.id)
    expect(signal?.aborted).toBe(true)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
    expect(publisher.images.value).toHaveLength(0)
    publisher.addImages([png('another.png')])
    await flushPromises()
    wrapper.unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })

  it('调整封面后按显示顺序提交图片键，并只发送真实 API 字段', async () => {
    await prepareValidItem()
    vi.mocked(itemApi.uploadImage).mockResolvedValueOnce({ urls: ['items/detail.png'] })
    publisher.addImages([png('detail.png')])
    await flushPromises()
    publisher.moveImage(1, 0)
    await publisher.submit()
    expect(itemApi.create).toHaveBeenCalledWith({
      categoryId: 7,
      title: '微单相机',
      description: '功能正常，包含原装配件',
      price: 150,
      conditionLevel: '九九新',
      meetupLocation: '图书馆大厅',
      imageUrls: ['items/detail.png', 'items/camera.png'],
    })
    expect(publisher.published.value).toEqual({ id: 42, title: '微单相机', pendingReview: true })
    expect(publisher.dirty.value).toBe(false)
  })

  it('必填信息不完整时不创建商品', async () => {
    await publisher.submit()
    expect(publisher.failure.value).toContain('补全商品信息')
    expect(itemApi.create).not.toHaveBeenCalled()
  })

  it('允许不填图片，支持 120 字标题、自定义成色及 255 字面交地点', async () => {
    await publisher.loadCategories()
    Object.assign(publisher.form, {
      title: '书'.repeat(120),
      categoryId: 7,
      condition: ' 良好，有少量笔记 ',
      price: 0.01,
      location: '地'.repeat(255),
      description: '附带学习笔记',
    })
    await publisher.submit()
    expect(itemApi.create).toHaveBeenCalledWith({
      categoryId: 7,
      title: '书'.repeat(120),
      description: '附带学习笔记',
      price: 0.01,
      conditionLevel: '良好，有少量笔记',
      meetupLocation: '地'.repeat(255),
      imageUrls: [],
    })
    expect(publisher.published.value?.pendingReview).toBe(true)
  })

  it.each([
    { title: '书'.repeat(121) },
    { condition: '新'.repeat(31) },
    { condition: '   ' },
    { description: '书'.repeat(5001) },
    { description: '   ' },
    { location: '' },
    { location: ' \t\n　 ' },
    { location: '地'.repeat(256) },
    { price: 0 },
    { price: Number.NaN },
    { categoryId: 99 },
  ])('拒绝超出接口限制的表单：%o', async (values) => {
    await prepareValidItem()
    Object.assign(publisher.form, values)
    await publisher.submit()
    expect(itemApi.create).not.toHaveBeenCalled()
    expect(publisher.failure.value).toContain('补全商品信息')
  })

  it('删除失败图片后可无图提交，并清除旧上传错误', async () => {
    await prepareValidItem()
    publisher.removeImage(publisher.images.value[0]!.id)
    publisher.imageError.value = '请等待所有图片上传成功'
    await publisher.submit()
    expect(itemApi.create).toHaveBeenCalledWith(expect.objectContaining({ imageUrls: [] }))
    expect(publisher.imageError.value).toBe('')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('提交期间防止重复请求和图片改动，成功后也不能重复提交', async () => {
    await prepareValidItem()
    let complete: (value: ItemDetailDto) => void = () => {}
    vi.mocked(itemApi.create).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    const first = publisher.submit()
    await publisher.submit()
    publisher.removeImage(publisher.images.value[0]!.id)
    expect(publisher.images.value).toHaveLength(1)
    expect(itemApi.create).toHaveBeenCalledOnce()
    complete(result)
    await first
    await publisher.submit()
    expect(itemApi.create).toHaveBeenCalledOnce()
  })

  it('提交失败保留所有输入和已上传图片以便重试', async () => {
    await prepareValidItem()
    vi.mocked(itemApi.create).mockRejectedValueOnce(new ApiError('服务暂时不可用', 'NETWORK_ERROR'))
    await publisher.submit()
    expect(publisher.failure.value).toBe('服务暂时不可用')
    expect(publisher.submitting.value).toBe(false)
    expect(publisher.form.title).toBe(' 微单相机 ')
    expect(publisher.images.value[0]?.url).toBe('items/camera.png')
    await publisher.submit()
    expect(itemApi.uploadImage).toHaveBeenCalledOnce()
    expect(publisher.published.value?.id).toBe(42)
  })

  it('切换账号后清理前一账号的图片，重新发布会清空上次表单', async () => {
    await prepareValidItem()
    if (auth.user) auth.user.id = 2
    await nextTick()
    expect(publisher.images.value).toHaveLength(0)
    publisher.reset()
    expect(publisher.form.title).toBe('')
    expect(publisher.dirty.value).toBe(false)
  })
})
