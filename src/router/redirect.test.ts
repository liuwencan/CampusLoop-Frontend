import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { safeRedirect } from './redirect'

const component = { template: '<div />' }
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', redirect: '/market' },
    { path: '/login', name: 'login', component },
    { path: '/register', name: 'register', component },
    { path: '/account', name: 'account', component },
    { path: '/market', name: 'market', component },
    { path: '/:pathMatch(.*)*', name: 'not-found', component },
  ],
})

describe('登录后的安全返回地址', () => {
  it.each([
    'https://example.com',
    '//example.com',
    '/\\example.com',
    '/login',
    '/register',
    '/unknown',
    '/',
    '/ account',
    undefined,
    ['/account'],
  ])('拒绝非法、认证循环或未知地址 %s', (value) => {
    expect(safeRedirect(value, router)).toBe('/market')
  })
  it('保留已注册的站内路径与查询参数', () => {
    expect(safeRedirect('/market?category=books', router)).toBe('/market?category=books')
  })
})
