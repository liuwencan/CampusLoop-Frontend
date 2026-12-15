import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import { chatApi } from '@/api/chat/chat.api'
import { identityApi } from '@/api/identity/identity.api'
import type { ChatMessageDto } from '@/api/chat/chat.dto'
import { itemApi } from '@/api/item/item.api'
import { orderApi } from '@/api/order/order.api'
import type { OrderDto } from '@/api/order/order.dto'
import { reportApi } from '@/api/report/report.api'
import { useAuthStore } from '@/modules/auth'
import { ApiError } from '@/services/http/error'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import frames from '../fixtures/notices.json'
import { useChatStore } from '../stores/chat.store'
import { connectChatSocket } from '../services/chat-socket'
import MessagesPage from './MessagesPage.vue'

vi.mock('../services/chat-socket', () => ({ connectChatSocket: vi.fn(() => vi.fn()) }))
let wrapper: VueWrapper
let chat: ReturnType<typeof useChatStore>

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }))
})
afterEach(() => {
  wrapper?.unmount()
  chat?.stopRealtime()
  vi.unstubAllGlobals()
})

async function render(kind: string) {
  const sample = frames.find(({ data }) => data.noticeType === kind)!.data
  const notice: ChatMessageDto = { ...sample, messageType: 'NOTICE' }
  const conversation = {
    id: notice.conversationId,
    peer: { id: notice.senderId, nickname: '校园助手', role: 'SYSTEM', avatarUrl: null },
    unreadCount: 1,
    lastMessage: notice,
    lastMessageAt: notice.createdAt,
    createdAt: notice.createdAt,
  }
  vi.spyOn(chatApi, 'conversation').mockResolvedValue(conversation)
  vi.spyOn(chatApi, 'conversations').mockResolvedValue({
    success: true,
    message: null,
    errorCode: null,
    data: [conversation],
    pageNo: 1,
    pageSize: 20,
    totalCount: 1,
    totalPage: 1,
  })
  vi.spyOn(chatApi, 'messages').mockResolvedValue({
    items: [notice],
    hasMore: false,
    nextCursor: notice.id,
  })
  vi.spyOn(chatApi, 'unread').mockResolvedValue({ unreadCount: 1 })
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.token = 'test-session'
  auth.user = {
    id: notice.receiverId,
    username: null,
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  chat = useChatStore(pinia)
  chat.startRealtime()
  const placeholder = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { name: ROUTE_NAMES.messages, path: '/messages/:conversationId', component: MessagesPage },
      { name: ROUTE_NAMES.market, path: '/market', component: placeholder },
      { name: ROUTE_NAMES.itemEdit, path: '/items/:id/edit', component: placeholder },
      { name: ROUTE_NAMES.orderDetail, path: '/orders/:id', component: placeholder },
    ],
  })
  await router.push('/messages/' + notice.conversationId)
  wrapper = mount(MessagesPage, {
    global: {
      plugins: [pinia, router],
      stubs: {
        MarketUserMenu: true,
        AModal: { template: '<div><slot /></div>' },
      },
    },
  })
  await flushPromises()
  return { router, notice, onEvent: vi.mocked(connectChatSocket).mock.calls.at(-1)![0].onEvent }
}

describe('消息中心系统会话', () => {
  it('按角色只读，预览无已读标记，正式帧原位确认并更新摘要', async () => {
    const { notice, onEvent } = await render('SYSTEM_ANNOUNCEMENT')
    expect(wrapper.get('h2').text()).toBe('校园助手')
    expect(wrapper.find('textarea, input[type=file], .pinned-product').exists()).toBe(false)
    expect(wrapper.get('.last-message').text()).toBe(notice.content)
    const data = {
      ...notice,
      messageType: 'NOTICE' as const,
      clientMessageId: 'new',
      content: '下一次维护',
    }
    onEvent({ type: 'NOTICE_PREVIEW', data: { ...data, id: null } })
    await flushPromises()
    expect(wrapper.findAll('.notice-card')).toHaveLength(2)
    expect(wrapper.findAll('[data-message-id]')).toHaveLength(1)
    expect(wrapper.get('.last-message').text()).toBe(notice.content)
    onEvent({ type: 'MESSAGE', data: { ...data, id: 48 } })
    await flushPromises()
    expect(wrapper.findAll('.notice-card')).toHaveLength(2)
    expect(wrapper.get('[data-message-id="48"]').text()).toContain('下一次维护')
    expect(wrapper.get('.last-message').text()).toBe('下一次维护')
    expect(wrapper.text()).not.toContain('预览')
  })
  it.each(['PENDING_REVIEW', 'REJECTED'] as const)(
    '驳回通知点击后查询本人最新商品，当前状态为 %s',
    async (status) => {
      const { router } = await render('ITEM_REVIEW_REJECTED')
      vi.spyOn(message, 'info').mockImplementation(vi.fn())
      const detail = vi.spyOn(itemApi, 'mineDetail').mockResolvedValue({
        id: 10,
        title: '新标题',
        description: '新描述',
        sellerId: 2,
        categoryId: 3,
        tradeMethod: 'MEETUP',
        conditionLevel: '九成新',
        status,
        price: 20,
        imageUrls: [],
      })
      await wrapper.get('.notice-action').trigger('click')
      await flushPromises()
      expect(detail).toHaveBeenCalledWith(10, expect.any(AbortSignal))
      if (status === 'REJECTED') expect(router.currentRoute.value.path).toBe('/items/10/edit')
      else {
        expect(router.currentRoute.value.name).toBe(ROUTE_NAMES.messages)
        expect(wrapper.get('.listing-card').text()).toContain('新标题')
      }
    },
  )
  it('订单通知读取最新详情后仅导航', async () => {
    const { router } = await render('ORDER_PAYMENT_EXPIRING')
    const detail = vi
      .spyOn(orderApi, 'detail')
      .mockResolvedValue({ id: 40, paymentStatus: 'PAID' } as OrderDto)
    await wrapper.get('.notice-action').trigger('click')
    await flushPromises()
    expect(detail).toHaveBeenCalledWith(40)
    expect(router.currentRoute.value.path).toBe('/orders/40')
  })
  it.each(['CAMPUS_AUTH_APPROVED', 'REAL_AUTH_APPROVED'])(
    '%s 打开对应认证弹窗并查询当前用户',
    async (kind) => {
      await render(kind)
      const campus = vi.spyOn(identityApi, 'campusStatus').mockResolvedValue({
        status: 'VERIFIED',
        realName: null,
        schoolName: null,
        campusName: null,
        reviewReason: null,
        studentNumber: null,
      })
      const real = vi
        .spyOn(identityApi, 'realStatus')
        .mockResolvedValue({ status: 'VERIFIED', maskedIdNumber: null, reviewReason: null })
      await wrapper.get('.notice-action').trigger('click')
      await vi.waitFor(() => expect(wrapper.find('.verification-dialog').exists()).toBe(true), {
        timeout: 3000,
      })
      expect(campus).toHaveBeenCalledTimes(kind.startsWith('CAMPUS') ? 1 : 0)
      expect(real).toHaveBeenCalledTimes(kind.startsWith('REAL') ? 1 : 0)
    },
  )
  it('举报弹窗显示最新反馈，原通知保留当时的意见', async () => {
    await render('REPORT_RESOLVED')
    vi.spyOn(reportApi, 'detail').mockResolvedValue({
      id: 5,
      reporterId: 1,
      targetType: 'ITEM',
      targetId: 10,
      reason: '违规',
      status: 'RESOLVED',
      handleReason: '最新处理意见',
      handledAt: null,
      createdAt: '2026-12-15T14:00:00',
      updatedAt: '2026-12-15T14:30:00',
    })
    await wrapper.get('.notice-action').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('最新处理意见')
    expect(wrapper.get('.notice-card').text()).toContain('已处理相关商品')
  })
  it('无权查看举报时提示错误并保留卡片', async () => {
    const { router } = await render('REPORT_RESOLVED')
    const error = vi.spyOn(message, 'error').mockImplementation(vi.fn())
    vi.spyOn(reportApi, 'detail').mockRejectedValue(new ApiError('无权查看', 'AUTH_FORBIDDEN'))
    await wrapper.get('.notice-action').trigger('click')
    await flushPromises()
    expect(reportApi.detail).toHaveBeenCalledWith(5, expect.any(AbortSignal))
    expect(error).toHaveBeenCalledWith('无权查看')
    expect(wrapper.get('.notice-card').text()).toContain('举报处理结果')
    expect(router.currentRoute.value.name).toBe(ROUTE_NAMES.messages)
  })
})
