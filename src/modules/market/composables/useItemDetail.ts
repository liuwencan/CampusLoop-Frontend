import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { itemApi } from '@/api/item/item.api'
import { favoriteApi } from '@/api/favorite/favorite.api'
import { orderApi } from '@/api/order/order.api'
import { useAuthStore } from '@/modules/auth'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'
import { toDemoDetail, toItemDetail } from '@/modules/market/model/detail.mapper'
import { useDemoBrowsingStore } from '@/modules/market/stores/demo-browsing.store'
import type { CreatedOrder, ItemDetail } from '@/modules/market/types/detail.types'
import { normalizeError } from '@/services/http/error'
import { openPaymentWindow, useAlipayPayment, type PaymentWindow } from '@/modules/payment'

export function useItemDetail(id: Ref<string>, demo: Ref<boolean>) {
  const auth = useAuthStore()
  const browsing = useDemoBrowsingStore()
  const item = ref<ItemDetail | null>(null)
  const loading = ref(false)
  const failure = ref('')
  const notFound = ref(false)
  const favorite = ref(false)
  const favoriteLoading = ref(false)
  const favoriteReady = ref(false)
  const actionError = ref('')
  const purchaseOpen = ref(false)
  const location = ref('')
  const submitting = ref(false)
  const createdOrder = ref<CreatedOrder | null>(null)
  const payment = useAlipayPayment()
  let controller: AbortController | undefined
  let favoriteRevision = 0
  const isFavorite = computed(() =>
    item.value?.demo ? browsing.favoriteIds.includes(item.value.id) : favorite.value,
  )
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
    actionError.value = ''
    purchaseOpen.value = false
    createdOrder.value = null
    payment.resetPayment()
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
        browsing.recordVisit(itemId)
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
      location.value = item.value.location
    } catch (error) {
      if (current.signal.aborted) return
      const normalized = normalizeError(error)
      notFound.value = normalized.status === 404 || normalized.code === 'RESOURCE_NOT_FOUND'
      if (!notFound.value) failure.value = normalized.message
    } finally {
      if (!current.signal.aborted) loading.value = false
    }
  }

  async function loadFavorite(): Promise<void> {
    const revision = ++favoriteRevision
    favorite.value = false
    favoriteReady.value = false
    if (!auth.isAuthenticated || !item.value || item.value.demo) return
    const itemId = item.value.id
    try {
      const favorites = await favoriteApi.list()
      if (revision !== favoriteRevision) return
      favorite.value = favorites.some((entry) => entry.id === itemId)
      favoriteReady.value = true
    } catch (error) {
      if (revision === favoriteRevision) actionError.value = normalizeError(error).message
    }
  }

  async function toggleFavorite(): Promise<void> {
    if (!item.value || favoriteLoading.value) return
    if (item.value.demo) {
      browsing.toggleFavorite(item.value.id)
      return
    }
    if (!auth.isAuthenticated) return
    favoriteLoading.value = true
    actionError.value = ''
    const currentItem = item.value
    const currentToken = auth.token
    try {
      if (!favoriteReady.value) {
        await loadFavorite()
        return
      }
      const next = !favorite.value
      await (next ? favoriteApi.add(currentItem.id) : favoriteApi.remove(currentItem.id))
      if (item.value === currentItem && auth.token === currentToken) {
        favorite.value = next
        if (currentItem.favoriteCount !== null)
          currentItem.favoriteCount = Math.max(0, currentItem.favoriteCount + (next ? 1 : -1))
      }
    } catch (error) {
      if (item.value === currentItem) actionError.value = normalizeError(error).message
    } finally {
      favoriteLoading.value = false
    }
  }

  function openPurchase(): void {
    if (!item.value || purchaseBlock.value) return
    actionError.value = ''
    location.value = item.value.location
    purchaseOpen.value = true
  }

  async function submitOrder(): Promise<void> {
    if (
      !item.value ||
      item.value.demo ||
      purchaseBlock.value ||
      submitting.value ||
      createdOrder.value
    )
      return
    actionError.value = ''
    const meetupLocation = location.value.trim()
    if (!meetupLocation || meetupLocation.length > 255) {
      actionError.value = '请填写 1–255 字的校内面交地点。'
      return
    }
    submitting.value = true
    const currentItem = item.value
    const currentToken = auth.token
    let popup: PaymentWindow | undefined
    try {
      popup = openPaymentWindow()
      const result = await orderApi.create(currentItem.id, {
        meetupLocation,
      })
      if (item.value !== currentItem || auth.token !== currentToken) {
        popup.close()
        return
      }
      createdOrder.value = {
        id: result.id,
        number: result.orderNo,
        price: Number(result.orderAmount),
        deadline: result.paymentDeadlineAt.replace('T', ' '),
      }
      await payment.startPayment(result.id, popup)
    } catch (error) {
      popup?.close()
      if (item.value === currentItem && auth.token === currentToken)
        actionError.value = normalizeError(error).message
    } finally {
      submitting.value = false
    }
  }

  function retryPayment(): void {
    if (createdOrder.value && auth.isAuthenticated) void payment.startPayment(createdOrder.value.id)
  }

  watch([id, demo], () => void load(), { immediate: true })
  watch([item, () => auth.token], () => void loadFavorite())
  watch(
    () => auth.token,
    () => {
      createdOrder.value = null
    },
    { flush: 'sync' },
  )
  onScopeDispose(() => {
    controller?.abort()
    favoriteRevision++
  })
  return {
    item,
    loading,
    failure,
    notFound,
    isFavorite,
    favoriteLoading,
    favoriteReady,
    actionError,
    purchaseOpen,
    location,
    submitting,
    createdOrder,
    purchaseBlock,
    load,
    toggleFavorite,
    openPurchase,
    submitOrder,
    retryPayment,
    ...payment,
  }
}
