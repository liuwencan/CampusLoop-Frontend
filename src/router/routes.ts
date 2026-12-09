import type { RouteRecordRaw } from 'vue-router'
import { authRoutes } from '@/modules/auth'
import { marketRoutes } from '@/modules/market'
import { orderRoutes } from '@/modules/orders'
import { favoriteRoutes } from '@/modules/favorites'
import { historyRoutes } from '@/modules/history'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: { name: ROUTE_NAMES.market } },
  ...authRoutes,
  ...marketRoutes,
  ...orderRoutes,
  ...favoriteRoutes,
  ...historyRoutes,
  {
    path: '/:pathMatch(.*)*',
    name: ROUTE_NAMES.notFound,
    component: () => import('@/app/NotFoundPage.vue'),
    meta: { title: '页面不存在' },
  },
]
