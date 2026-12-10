import { computed, onScopeDispose, reactive, ref, watch } from 'vue'
import { useAuthStore } from '@/modules/auth'
import { itemApi } from '@/api/item/item.api'
import { ApiError, normalizeError } from '@/services/http/error'
import { PUBLISH_LIMITS } from '@/modules/market/constants/publish'
import type {
  PublishedItem,
  PublishCategory,
  PublishFormValues,
  PublishImage,
} from '@/modules/market/types/publish.types'

function emptyForm(): PublishFormValues {
  return {
    title: '',
    categoryId: undefined,
    condition: undefined,
    price: undefined,
    location: '',
    description: '',
  }
}

export function useItemPublish() {
  const auth = useAuthStore()
  const form = reactive<PublishFormValues>(emptyForm())
  const categories = ref<PublishCategory[]>([])
  const categoriesLoading = ref(false)
  const categoryError = ref('')
  const images = ref<PublishImage[]>([])
  const imageError = ref('')
  const failure = ref('')
  const submitting = ref(false)
  const published = ref<PublishedItem | null>(null)
  const requests = new Map<string, AbortController>()
  const eligible = computed(
    () =>
      auth.isAuthenticated &&
      auth.user?.accountStatus === 'ACTIVE' &&
      auth.user.campusVerification === 'VERIFIED' &&
      auth.user.realVerification === 'VERIFIED',
  )
  const uploading = computed(() => images.value.some((image) => image.status === 'uploading'))
  const dirty = computed(
    () =>
      !published.value &&
      (images.value.length > 0 ||
        Object.values(form).some((value) => value !== undefined && value !== '')),
  )

  async function loadCategories(): Promise<void> {
    if (categoriesLoading.value) return
    categoriesLoading.value = true
    categoryError.value = ''
    try {
      const result = await itemApi.categories()
      categories.value = result
        .filter((category) => category.enabled)
        .map((category) => ({ value: category.id, label: category.name }))
      if (!categories.value.length) categoryError.value = '暂无可用分类，请稍后重试。'
    } catch (error) {
      categoryError.value = normalizeError(error).message
    } finally {
      categoriesLoading.value = false
    }
  }

  async function uploadImage(image: PublishImage): Promise<void> {
    if (!eligible.value || submitting.value || image.status === 'done' || requests.has(image.id))
      return
    const controller = new AbortController()
    requests.set(image.id, controller)
    image.status = 'uploading'
    image.progress = 0
    image.error = undefined
    try {
      const response = await itemApi.uploadImage(image.file, controller.signal, (percent) => {
        image.progress = percent
      })
      if (controller.signal.aborted) return
      const url = response.urls[0]
      if (!url) throw new ApiError('图片上传失败，请重试。', 'INVALID_RESPONSE')
      image.url = url
      image.status = 'done'
      image.progress = 100
    } catch (error) {
      if (controller.signal.aborted) return
      image.status = 'error'
      image.error = normalizeError(error).message
    } finally {
      requests.delete(image.id)
    }
  }

  function addImages(files: readonly File[]): void {
    imageError.value = ''
    if (!eligible.value || submitting.value) return
    const errors: string[] = []
    for (const file of files) {
      if (images.value.length >= PUBLISH_LIMITS.images) {
        errors.push(`最多上传 ${PUBLISH_LIMITS.images} 张图片。`)
        break
      }
      const validFormat =
        (file.type === 'image/jpeg' && /\.jpe?g$/i.test(file.name)) ||
        (file.type === 'image/png' && /\.png$/i.test(file.name)) ||
        (file.type === 'image/webp' && /\.webp$/i.test(file.name))
      if (!validFormat || file.size === 0 || file.size > PUBLISH_LIMITS.imageBytes) {
        errors.push(`${file.name}：请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。`)
        continue
      }
      images.value.push({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        url: '',
        status: 'uploading',
        progress: 0,
      })
      const image = images.value.at(-1)
      if (image) void uploadImage(image)
    }
    imageError.value = [...new Set(errors)].join(' ')
  }

  function removeImage(id: string): void {
    if (submitting.value) return
    const image = images.value.find((entry) => entry.id === id)
    if (!image) return
    requests.get(id)?.abort()
    URL.revokeObjectURL(image.previewUrl)
    images.value = images.value.filter((entry) => entry.id !== id)
  }

  function moveImage(from: number, to: number): void {
    if (submitting.value || from === to || to < 0 || to >= images.value.length) return
    const [image] = images.value.splice(from, 1)
    if (image) images.value.splice(to, 0, image)
  }

  async function submit(): Promise<void> {
    if (submitting.value || published.value) return
    failure.value = ''
    imageError.value = ''
    if (!eligible.value) {
      failure.value = '账号需正常且校园身份、实名认证均通过后，才可提交发布。'
      return
    }
    if (images.value.some((image) => image.status !== 'done')) {
      imageError.value = '请等待所有图片上传成功，或删除上传失败的图片后再提交。'
      return
    }
    const { title, description, categoryId, condition, price, location } = form
    if (
      !title.trim() ||
      title.length > PUBLISH_LIMITS.title ||
      !description.trim() ||
      description.length > PUBLISH_LIMITS.description ||
      !categoryId ||
      !categories.value.some((category) => category.value === categoryId) ||
      !condition?.trim() ||
      condition.length > PUBLISH_LIMITS.condition ||
      price == null ||
      !Number.isFinite(price) ||
      price < 0.01 ||
      !location.trim() ||
      location.length > PUBLISH_LIMITS.location
    ) {
      failure.value = '请检查并补全商品信息后再提交。'
      return
    }
    submitting.value = true
    try {
      const result = await itemApi.create({
        categoryId,
        title: title.trim(),
        description: description.trim(),
        conditionLevel: condition.trim(),
        price: Number(price.toFixed(2)),
        meetupLocation: location.trim(),
        imageUrls: images.value.map((image) => image.url),
      })
      published.value = {
        id: result.id,
        title: result.title,
        pendingReview: result.status === 'PENDING_REVIEW',
      }
    } catch (error) {
      failure.value = normalizeError(error).message
    } finally {
      submitting.value = false
    }
  }

  function clearImages(): void {
    requests.forEach((request) => request.abort())
    requests.clear()
    images.value.forEach((image) => URL.revokeObjectURL(image.previewUrl))
    images.value = []
  }

  function reset(): void {
    clearImages()
    Object.assign(form, emptyForm())
    published.value = null
    failure.value = ''
    imageError.value = ''
  }

  // 图片对象属于上传者；切换账号后不可复用上一账号的图片键。
  watch(() => auth.user?.id, clearImages)
  onScopeDispose(clearImages)

  return {
    form,
    categories,
    categoriesLoading,
    categoryError,
    images,
    imageError,
    failure,
    submitting,
    published,
    eligible,
    uploading,
    dirty,
    loadCategories,
    addImages,
    uploadImage,
    removeImage,
    moveImage,
    submit,
    reset,
  }
}
