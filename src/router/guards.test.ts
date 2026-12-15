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
  it('确认订单要求登录，登录后可返回原商品的下单页，示例预览对游客开放', async () => {
    const router = createTestRouter()
    const target = '/market/items/42/checkout'
    await router.push(target)
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe(target)
    await router.push('/market/demo/1/checkout')
    expect(router.currentRoute.value.name).toBe('demo-item-checkout')
  })
  it('游客可以浏览卖家主页，私人账号入口仍要求登录', async () => {
    const router = createTestRouter()
    await router.push('/users/2?panel=orders')
    expect(router.currentRoute.value.name).toBe('seller-profile')
    expect(router.currentRoute.value.params.sellerId).toBe('2')
    expect(document.title).toBe('卖家主页 · CampusLoop 循物')
    await router.push('/account?panel=orders')
    expect(router.currentRoute.value.name).toBe('login')
  })
  it('商品编辑要求登录并保留商品编辑地址', async () => {
    const router = createTestRouter()
    await router.push('/market/items/42/edit')
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/market/items/42/edit')
  })
  it.each(['/orders', '/favorites', '/history', '/account/items'])(
    '已移除的独立页面 %s 显示不存在',
    async (path) => {
      const router = createTestRouter()
      await router.push(path)
      expect(router.currentRoute.value.name).toBe('not-found')
    },
  )

  it.each(['orders', 'favorites', 'history', 'listings', 'reports'])(
    '个人主页的 %s 面板要求登录并保留返回地址',
    async (panel) => {
      const router = createTestRouter()
      const target = `/account?panel=${panel}`
      await router.push(target)
      expect(router.currentRoute.value.name).toBe('login')
      expect(router.currentRoute.value.query.redirect).toBe(target)
    },
  )

  it('消息中心与历史会话统一要求登录并保留返回地址', async () => {
    const router = createTestRouter()
    await router.push('/messages/5')
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/messages/5')
  })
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
