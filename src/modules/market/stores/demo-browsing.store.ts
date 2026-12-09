import { ref } from 'vue'
import { defineStore } from 'pinia'

/** 示例浏览状态跨列表和详情共享；刷新清空，不代表账号收藏。 */
export const useDemoBrowsingStore = defineStore('demo-browsing', () => {
  const favoriteIds = ref<number[]>([])
  const historyIds = ref<number[]>([])
  const historyViewedAt = ref<Record<number, number>>({})
  const historyInitialized = ref(false)
  const favoritesInitialized = ref(false)
  function initializeFavoritePreview(ids: number[]): void {
    if (favoritesInitialized.value) return
    favoriteIds.value = [...ids]
    favoritesInitialized.value = true
  }
  function toggleFavorite(id: number): void {
    favoritesInitialized.value = true
    favoriteIds.value = favoriteIds.value.includes(id)
      ? favoriteIds.value.filter((value) => value !== id)
      : [...favoriteIds.value, id]
  }
  function initializeHistoryPreview(visits: readonly { id: number; viewedAt: number }[]): void {
    if (historyInitialized.value) return
    historyInitialized.value = true
    if (historyIds.value.length) return
    historyIds.value = visits.map((visit) => visit.id)
    historyViewedAt.value = Object.fromEntries(visits.map((visit) => [visit.id, visit.viewedAt]))
  }
  function recordVisit(id: number): void {
    historyInitialized.value = true
    historyViewedAt.value[id] = Date.now()
    historyIds.value = [id, ...historyIds.value.filter((value) => value !== id)]
  }
  function removeVisit(id: number): void {
    historyInitialized.value = true
    historyIds.value = historyIds.value.filter((value) => value !== id)
    delete historyViewedAt.value[id]
  }
  function clearHistory(): void {
    historyInitialized.value = true
    historyIds.value = []
    historyViewedAt.value = {}
  }
  return {
    favoriteIds,
    historyIds,
    historyViewedAt,
    initializeFavoritePreview,
    initializeHistoryPreview,
    toggleFavorite,
    recordVisit,
    removeVisit,
    clearHistory,
  }
})
