import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { favoriteApi } from '@/api/favorite/favorite.api'
import { useAuthStore } from '@/modules/auth'
import { useDemoBrowsingStore } from '@/modules/market/stores/demo-browsing.store'
import { normalizeError } from '@/services/http/error'
import { usePurchaseItem } from './usePurchaseItem'

export function useItemDetail(id: Ref<string>, demo: Ref<boolean>) {
  const auth = useAuthStore()
  const browsing = useDemoBrowsingStore()
  const product = usePurchaseItem(id, demo)
  const { item } = product
  const favorite = ref(false)
  const favoriteLoading = ref(false)
  const favoriteReady = ref(false)
  const actionError = ref('')
  let favoriteRevision = 0
  const isFavorite = computed(() =>
    item.value?.demo ? browsing.favoriteIds.includes(item.value.id) : favorite.value,
  )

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

  watch(
    item,
    (current) => {
      actionError.value = ''
      if (current?.demo) browsing.recordVisit(current.id)
    },
    { immediate: true },
  )
  watch([item, () => auth.token], () => void loadFavorite())
  onScopeDispose(() => {
    favoriteRevision++
  })
  return {
    ...product,
    isFavorite,
    favoriteLoading,
    favoriteReady,
    actionError,
    toggleFavorite,
  }
}
