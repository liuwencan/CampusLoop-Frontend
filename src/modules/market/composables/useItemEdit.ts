import { computed, onScopeDispose, reactive, ref } from 'vue'
import { itemApi } from '@/api/item/item.api'
import type { ItemDetailDto, UpdateItemDto } from '@/api/item/item.dto'
import { ApiError, normalizeError } from '@/services/http/error'
import { MARKET_CATEGORIES } from '@/modules/market/constants/market'
import { DEMO_LISTINGS } from '@/modules/market/data/demo-listings'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'
import { IMAGE_ACCEPT, PUBLISH_LIMITS } from '@/modules/market/constants/publish'
import type { ProductCondition } from '@/modules/market/types/market.types'
import type { PublishCategory, PublishFormValues } from '@/modules/market/types/publish.types'

export interface EditImage {
  id: string
  url: string
  file?: File
  status: 'existing' | 'uploading' | 'done' | 'error'
  progress: number
  error?: string
}

const fallbackCategories: PublishCategory[] = MARKET_CATEGORIES.filter(
  (entry) => entry.value !== 'all',
).map((entry, index) => ({ value: index + 1, label: entry.label }))

function fallbackForm(): PublishFormValues {
  return {
    title: '罗技 MX Keys Mini 无线蓝牙键盘 深灰灰',
    categoryId: 1,
    condition: '九九新',
    price: 360,
    location: '紫金港 · 东区教学楼一楼大厅',
    description:
      '2025 年 10 月购入，目前爱惜无磕碰，键帽无打油，支持多设备蓝牙切换与 Type-C 充电，原装充电线与包装盒均在。工作日晚上或周末可在紫金港东区教学楼一楼验货。',
  }
}

const fallbackImages = [
  '/images/market/product-1.png',
  '/images/market/keyboard-angle.png',
  '/images/market/keyboard-keycaps.png',
  '/images/market/keyboard-accessories.png',
]

function createFallbackImages(): EditImage[] {
  return fallbackImages.map((url, index) => ({
    id: `demo-image-${index}`,
    url,
    status: 'existing',
    progress: 100,
  }))
}

function fromDto(dto: ItemDetailDto): { form: PublishFormValues; images: EditImage[] } {
  return {
    form: {
      title: dto.title,
      categoryId: dto.categoryId,
      condition: dto.conditionLevel as ProductCondition,
      price: Number(dto.price),
      location: dto.meetupLocation ?? '',
      description: dto.description,
    },
    images: dto.imageUrls.map((url, index) => ({
      id: `existing-${index}-${url}`,
      url,
      status: 'existing',
      progress: 100,
    })),
  }
}

export function useItemEdit(rawId: string) {
  const numericId = Number(rawId)
  const demo = !/^\d+$/.test(rawId) || !Number.isSafeInteger(numericId) || numericId <= 0
  const form = reactive<PublishFormValues>(
    demo
      ? fallbackForm()
      : {
          title: '',
          categoryId: undefined,
          condition: '',
          price: undefined,
          location: '',
          description: '',
        },
  )
  const categories = ref<PublishCategory[]>(demo ? fallbackCategories : [])
  const images = ref<EditImage[]>(demo ? createFallbackImages() : [])
  const preview = demo ? DEMO_LISTINGS.find((item) => `demo-${item.id}` === rawId) : undefined
  if (preview) {
    const category = MARKET_CATEGORIES.find(
      (entry) => entry.value === DEMO_PRODUCTS.find((item) => item.id === preview.id)?.category,
    )
    Object.assign(form, {
      categoryId: fallbackCategories.find((entry) => entry.label === category?.label)?.value ?? 1,
      title: preview.title,
      price: preview.price,
      condition: preview.condition,
      location: preview.location,
      description: `${preview.title}，功能正常，支持校内面交验货。（示例商品）`,
    })
    images.value = [
      {
        id: `demo-${preview.id}`,
        url: preview.image,
        status: 'existing',
        progress: 100,
      },
    ]
  }
  const loading = ref(!demo)
  const categoriesLoading = ref(false)
  const saving = ref(false)
  const saved = ref(false)
  const failure = ref('')
  const loaded = ref(demo)
  const imageError = ref('')
  const requests = new Map<string, AbortController>()

  const uploading = computed(() => images.value.some((image) => image.status === 'uploading'))
  const dirty = computed(() => !saved.value)

  async function loadCategories(): Promise<void> {
    categoriesLoading.value = true
    try {
      const result = await itemApi.categories()
      const enabled = result.filter((category) => category.enabled)
      if (enabled.length)
        categories.value = enabled.map(({ id, name }) => ({ value: id, label: name }))
    } catch (error) {
      if (!demo) throw error
    } finally {
      categoriesLoading.value = false
    }
  }

  async function load(): Promise<void> {
    if (demo) {
      loading.value = false
      return
    }
    loading.value = true
    loaded.value = false
    failure.value = ''
    try {
      const dto = await itemApi.mineDetail(numericId)
      if (dto.status === 'PENDING_REVIEW' || dto.status === 'SOLD') {
        throw new ApiError('审核中或已售出的商品不能编辑。', 'ITEM_STATE_CONFLICT')
      }
      const next = fromDto(dto)
      Object.assign(form, next.form)
      images.value = next.images
      await loadCategories()
      loaded.value = true
    } catch (error) {
      failure.value = normalizeError(error).message
    } finally {
      loading.value = false
    }
  }

  async function uploadImage(image: EditImage): Promise<void> {
    if (!image.file || requests.has(image.id)) return
    const controller = new AbortController()
    requests.set(image.id, controller)
    image.status = 'uploading'
    image.progress = 0
    image.error = undefined
    try {
      if (demo) {
        image.status = 'done'
        image.progress = 100
        return
      }
      const result = await itemApi.uploadImage(image.file, controller.signal, (percent) => {
        image.progress = percent
      })
      image.url = result.urls[0] || ''
      if (!image.url) throw new Error('图片上传失败，请重试。')
      image.status = 'done'
      image.progress = 100
    } catch (error) {
      if (!controller.signal.aborted) {
        image.status = 'error'
        image.error = normalizeError(error).message
      }
    } finally {
      requests.delete(image.id)
    }
  }

  function addImages(files: readonly File[]): void {
    imageError.value = ''
    const errors: string[] = []
    for (const file of files) {
      if (images.value.length >= PUBLISH_LIMITS.images) break
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > PUBLISH_LIMITS.imageBytes) {
        errors.push(`${file.name}：请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。`)
        continue
      }
      const image: EditImage = {
        id: crypto.randomUUID(),
        url: URL.createObjectURL(file),
        file,
        status: 'uploading',
        progress: 0,
      }
      images.value.push(image)
      void uploadImage(image)
    }
    imageError.value = [...new Set(errors)].join(' ')
  }

  function removeImage(id: string): void {
    if (saving.value) return
    const image = images.value.find((entry) => entry.id === id)
    if (!image) return
    requests.get(id)?.abort()
    if (image.file) URL.revokeObjectURL(image.url)
    images.value = images.value.filter((entry) => entry.id !== id)
  }

  function moveImage(from: number, to: number): void {
    if (from === to || to < 0 || to >= images.value.length) return
    const [image] = images.value.splice(from, 1)
    if (image) images.value.splice(to, 0, image)
  }

  async function save(): Promise<boolean> {
    if (saving.value || loading.value || !loaded.value) return false
    failure.value = ''
    imageError.value = ''
    if (images.value.some((image) => image.status === 'uploading' || image.status === 'error')) {
      imageError.value = '请等待所有图片上传成功，或删除上传失败的图片后再保存。'
      return false
    }
    if (
      !form.title.trim() ||
      form.title.length > PUBLISH_LIMITS.title ||
      !form.categoryId ||
      !form.condition?.trim() ||
      form.condition.length > PUBLISH_LIMITS.condition ||
      form.price == null ||
      !Number.isFinite(form.price) ||
      form.price < 0.01 ||
      !form.location.trim() ||
      form.location.length > PUBLISH_LIMITS.location ||
      !form.description.trim() ||
      form.description.length > PUBLISH_LIMITS.description
    ) {
      failure.value = '请检查并补全商品信息后再保存。'
      return false
    }
    saving.value = true
    try {
      if (!demo) {
        const payload: UpdateItemDto = {
          categoryId: form.categoryId,
          title: form.title.trim(),
          description: form.description.trim(),
          conditionLevel: form.condition.trim(),
          price: Number(form.price.toFixed(2)),
          meetupLocation: form.location.trim(),
          imageUrls: images.value.map((image) => image.url).filter(Boolean),
        }
        await itemApi.update(numericId, payload)
      }
      saved.value = true
      return true
    } catch (error) {
      failure.value = normalizeError(error).message
      return false
    } finally {
      saving.value = false
    }
  }

  onScopeDispose(() => {
    requests.forEach((request) => request.abort())
    images.value.forEach((image) => {
      if (image.file) URL.revokeObjectURL(image.url)
    })
  })

  return {
    form,
    categories,
    images,
    loading,
    categoriesLoading,
    saving,
    saved,
    failure,
    loaded,
    imageError,
    uploading,
    dirty,
    demo,
    load,
    loadCategories,
    addImages,
    uploadImage,
    removeImage,
    moveImage,
    save,
    imageAccept: IMAGE_ACCEPT,
  }
}
