import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const orderRoutes: RouteRecordRaw[] = [
  {
    path: '/orders/:id',
    name: ROUTE_NAMES.orderDetail,
    component: () => import('./pages/OrderDetailPage.vue'),
    meta: { title: '订单详情', requiresAuth: true },
  },
]
