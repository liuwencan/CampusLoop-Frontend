import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const marketRoutes: RouteRecordRaw[] = [
  {
    path: '/market/items/:id',
    name: ROUTE_NAMES.itemDetail,
    component: () => import('@/modules/market/pages/ItemDetailPage.vue'),
    meta: { title: '商品详情' },
  },
  {
    path: '/market/items/:id/checkout',
    name: ROUTE_NAMES.itemCheckout,
    component: () => import('@/modules/market/pages/ItemCheckoutPage.vue'),
    meta: { title: '确认订单', requiresAuth: true },
  },
  {
    path: '/market/demo/:id/checkout',
    name: ROUTE_NAMES.demoItemCheckout,
    component: () => import('@/modules/market/pages/ItemCheckoutPage.vue'),
    meta: { title: '下单预览' },
  },
  {
    path: '/market/items/:id/edit',
    name: ROUTE_NAMES.itemEdit,
    component: () => import('@/modules/market/pages/ItemEditPage.vue'),
    meta: { title: '编辑商品', requiresAuth: true },
  },
  {
    path: '/market/demo/:id',
    name: ROUTE_NAMES.demoItemDetail,
    component: () => import('@/modules/market/pages/ItemDetailPage.vue'),
    meta: { title: '示例商品详情' },
  },
  {
    path: '/market/publish',
    name: ROUTE_NAMES.publish,
    component: () => import('@/modules/market/pages/ItemPublishPage.vue'),
    // 允许先填写；上传和提交由真实会话与双认证状态控制，后端再次校验。
    meta: { title: '发布闲置商品' },
  },
  {
    path: '/market',
    name: ROUTE_NAMES.market,
    component: () => import('@/modules/market/pages/MarketEntryPage.vue'),
    meta: { title: '校园闲置市场' },
  },
]
