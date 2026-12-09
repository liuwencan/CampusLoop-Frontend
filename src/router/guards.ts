import type { Router } from 'vue-router'
import { useAuthStore } from '@/modules/auth'
import { pinia } from '@/store'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { safeRedirect } from './redirect'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    requiresAuth?: boolean
    guestOnly?: boolean
  }
}

/** 认证和会话恢复统一在路由边界处理，页面无需复制鉴权判断。 */
export function installGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const auth = useAuthStore(pinia)
    // 公开首页也恢复会话；网络异常仍允许浏览公开内容。
    try {
      await auth.restoreSession()
    } catch {
      return to.meta.requiresAuth
        ? { name: ROUTE_NAMES.login, query: { redirect: to.fullPath, reason: 'connection' } }
        : true
    }
    if (to.meta.requiresAuth && !auth.isAuthenticated) {
      return { name: ROUTE_NAMES.login, query: { redirect: to.fullPath, reason: 'expired' } }
    }
    if (to.meta.guestOnly && auth.isAuthenticated) return safeRedirect(to.query.redirect, router)
  })
  router.afterEach((to) => {
    document.title = `${to.meta.title || '校园市集'} · CampusLoop 循物`
  })
}
