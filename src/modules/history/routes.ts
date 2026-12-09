import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const historyRoutes: RouteRecordRaw[] = [
  {
    path: '/history',
    name: ROUTE_NAMES.history,
    component: () => import('./pages/HistoryPage.vue'),
    meta: { title: '浏览历史' },
  },
]
