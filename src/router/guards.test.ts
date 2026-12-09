import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth'
import { pinia } from '@/store'
import { installGuards } from './guards'
import { routes } from './routes'

// 保留实际路由、元信息和重定向，只替换页面以隔离视觉组件。
function createTestRouter() {
  const component = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: routes.map((route) =>
      route.redirect ? route : { path: route.path, name: route.name, meta: route.meta, component },
    ),
  })
  installGuards(router)
  return router
}

beforeEach(() => {
  useAuthStore(pinia).clearSession()
})

describe('市场入口与认证守卫', () => {
  it('游客可以先填写发布表单，认证交由上传和提交边界控制', async () => {
    const router = createTestRouter()
    await router.push('/market/publish')
    expect(router.currentRoute.value.name).toBe('publish')
    expect(document.title).toBe('发布闲置商品 · CampusLoop 循物')
  })

  it('游客访问网址默认进入市场，个人中心仍受保护', async () => {
    const router = createTestRouter()
    await router.push('/')
    expect(router.currentRoute.value.name).toBe('market')
    await router.push('/account')
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/account')
  })

  it('已登录访问根地址或登录页均进入市场，并恢复会话', async () => {
    const auth = useAuthStore(pinia)
    const restore = vi.spyOn(auth, 'restoreSession').mockImplementation(async () => {
      auth.token = 'test-token'
      auth.user = {
        id: 1,
        username: 'student',
        displayName: '同学',
        role: 'USER',
        accountStatus: 'ACTIVE',
        campusVerification: null,
        realVerification: null,
      }
    })
    const router = createTestRouter()
    await router.push('/')
    expect(restore).toHaveBeenCalled()
    expect(router.currentRoute.value.name).toBe('market')
    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('market')
  })

  it('会话恢复网络故障不会阻止游客浏览首页', async () => {
    vi.spyOn(useAuthStore(pinia), 'restoreSession').mockRejectedValue(new Error('offline'))
    const router = createTestRouter()
    await router.push('/')
    expect(router.currentRoute.value.name).toBe('market')
    await router.push('/account')
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.reason).toBe('connection')
  })
})
