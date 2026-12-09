import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const favoriteRoutes: RouteRecordRaw[] = [
  {
    path: '/favorites',
    name: ROUTE_NAMES.favorites,
    component: () => import('./pages/FavoritesPage.vue'),
    // 公开入口支持示例预览；账号收藏仅在会话恢复成功后请求。
    meta: { title: '我的收藏' },
  },
]
