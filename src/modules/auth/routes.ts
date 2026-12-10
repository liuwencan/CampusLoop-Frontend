import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const authRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: ROUTE_NAMES.login,
    component: () => import('./pages/AuthPage.vue'),
    meta: { title: '登录', guestOnly: true },
  },
  {
    path: '/register',
    name: ROUTE_NAMES.register,
    component: () => import('./pages/AuthPage.vue'),
    meta: { title: '注册', guestOnly: true },
  },
  {
    path: '/account',
    name: ROUTE_NAMES.account,
    component: () => import('./pages/AccountPage.vue'),
    meta: { title: '个人主页', requiresAuth: true },
  },
  {
    path: '/users/:sellerId(\\d+)',
    name: ROUTE_NAMES.sellerProfile,
    component: () => import('./pages/AccountPage.vue'),
    meta: { title: '卖家主页' },
  },
]
