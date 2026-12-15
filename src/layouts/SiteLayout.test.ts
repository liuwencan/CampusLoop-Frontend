import { afterEach, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { chatApi } from '@/api/chat/chat.api'
import { useAuthStore } from '@/modules/auth'
import { useChatStore } from '@/modules/messages'
import { connectChatSocket } from '@/modules/messages/services/chat-socket'
import { routes } from '@/router/routes'
import SiteLayout from './SiteLayout.vue'

vi.mock('@/modules/messages/services/chat-socket', () => ({ connectChatSocket: vi.fn() }))

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

it('侧栏消息角标随登录和未读数变化，切换页面复用连接，退出后隐藏', async () => {
  vi.useFakeTimers()
  const stop = vi.fn()
  vi.mocked(connectChatSocket).mockReturnValue(stop)
  const unread = vi.spyOn(chatApi, 'unread').mockResolvedValue({ unreadCount: 7 })
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/market')
  wrapper = mount(SiteLayout, {
    attachTo: document.body,
    global: { plugins: [pinia, router], stubs: { AssistantChatPanel: true } },
  })
  const link = wrapper.get('a[href="/messages"]')
  expect(link.get('.ant-badge-count').isVisible()).toBe(false)
  expect(connectChatSocket).not.toHaveBeenCalled()
  expect(unread).not.toHaveBeenCalled()

  auth.token = 'test'
  auth.user = {
    id: 1,
    username: null,
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  await vi.advanceTimersByTimeAsync(250)
  expect(link.get('.ant-badge-count').isVisible()).toBe(true)
  expect(link.get('.ant-badge-count').attributes('title')).toBe('7')
  expect(link.attributes('aria-label')).toBe('消息，7 条未读')
  await router.push('/messages')
  await router.push('/market')
  expect(connectChatSocket).toHaveBeenCalledTimes(1)
  unread.mockResolvedValue({ unreadCount: 120 })
  await useChatStore(pinia).synchronize()
  expect(link.get('.ant-badge-count').text()).toBe('99+')
  expect(link.attributes('aria-label')).toBe('消息，120 条未读')

  auth.clearSession()
  await vi.advanceTimersByTimeAsync(250)
  expect(stop).toHaveBeenCalledOnce()
  expect(link.attributes('aria-label')).toBe('消息')
  expect(link.get('.ant-badge-count').isVisible()).toBe(false)
})
