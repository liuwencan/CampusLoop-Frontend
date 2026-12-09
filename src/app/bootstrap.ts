import type { App } from 'vue'
import { pinia } from '@/store'
import { router } from '@/router'
import { useAuthStore } from '@/modules/auth'
import { configureHttpAuth } from '@/services/http/client'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import 'ant-design-vue/dist/reset.css'
import '@/shared/styles/global.css'

/** 组合基础设施；先注册 Pinia 和 HTTP 桥，再启动会触发会话恢复的 Router。 */
export function bootstrap(app: App): void {
  app.use(pinia)
  const auth = useAuthStore(pinia)
  configureHttpAuth({
    getToken: () => auth.token,
    onUnauthorized: () => {
      auth.clearSession()
      const current = router.currentRoute.value
      if (current.meta.requiresAuth) {
        void router.replace({
          name: ROUTE_NAMES.login,
          query: { redirect: current.fullPath, reason: 'expired' },
        })
      }
    },
  })
  app.use(router)
}
