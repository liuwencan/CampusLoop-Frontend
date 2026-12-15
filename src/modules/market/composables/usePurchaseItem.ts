import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { itemApi } from '@/api/item/item.api'
import { useAuthStore } from '@/modules/auth'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'
import { toDemoDetail, toItemDetail } from '@/modules/market/model/detail.mapper'
import type { ItemDetail } from '@/modules/market/types/detail.types'
import { normalizeError } from '@/services/http/error'

export function usePurchaseItem(id: Ref<string>, demo: Ref<boolean>) {
  const auth = useAuthStore()
  const item = ref<ItemDetail | null>(null)
  const loading = ref(false)
  const failure = ref('')
  const notFound = ref(false)
  let controller: AbortController | undefined
  const purchaseBlock = computed(() => {
    if (!item.value?.onSale || !item.value.approved) return '商品当前不可交易'
    if (item.value.demo) return ''
    if (!auth.isAuthenticated) return '登录后购买'
    if (auth.user?.id === item.value.sellerId) return '不能购买自己发布的商品'
    if (auth.user?.accountStatus !== 'ACTIVE') return '当前账号受限，暂时无法下单'
    if (auth.user.campusVerification !== 'VERIFIED' || auth.user.realVerification !== 'VERIFIED')
      return '完成校园与实名认证后可下单'
    return ''
  })

  async function load(): Promise<void> {
    controller?.abort()
    const current = new AbortController()
    controller = current
    item.value = null
    failure.value = ''
    notFound.value = false
    loading.value = true
    try {
      const itemId = Number(id.value)
      if (!/^\d+$/.test(id.value) || !Number.isSafeInteger(itemId) || itemId <= 0) {
        notFound.value = true
        return
      }
      if (demo.value) {
        const product = DEMO_PRODUCTS.find((product) => product.id === itemId)
        if (!product) {
          notFound.value = true
          return
        }
        item.value = toDemoDetail(product)
      } else {
        const dto = await itemApi.detail(itemId, current.signal)
        if (current.signal.aborted) return
        item.value = toItemDetail(dto, '未分类')
        // 分类失败不阻塞详情，保留真实商品信息。
        void itemApi
          .categories()
          .then((categories) => {
            if (!current.signal.aborted && item.value)
              item.value.categoryLabel =
                categories.find((category) => category.id === dto.categoryId)?.name || '未分类'
          })
          .catch(() => {})
      }
    } catch (error) {
      if (current.signal.aborted) return
      const normalized = normalizeError(error)
      notFound.value = normalized.status === 404 || normalized.code === 'RESOURCE_NOT_FOUND'
      if (!notFound.value) failure.value = normalized.message
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  watch([id, demo], () => void load(), { immediate: true })
  onScopeDispose(() => controller?.abort())
  return { item, loading, failure, notFound, purchaseBlock, load }
}
