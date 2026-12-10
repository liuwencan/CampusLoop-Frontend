import type { RouteRecordRaw } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

export const messageRoutes: RouteRecordRaw[] = [
  {
    path: '/messages/:conversationId?',
    name: ROUTE_NAMES.messages,
    component: () => import('@/modules/messages/pages/MessagesPage.vue'),
    meta: { title: '消息中心', requiresAuth: true },
  },
]
