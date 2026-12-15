import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import ChatPanel from './ChatPanel.vue'
import ChatProductCard from './ChatProductCard.vue'
import { toChatConversation, toChatMessage } from '@/modules/messages/model/chat.mapper'

let triggerIntersection: (() => void) | undefined
class FakeObserver {
  constructor(callback: () => void) {
    triggerIntersection = callback
  }
  observe(): void {}
  disconnect(): void {}
  unobserve(): void {}
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('聊天面板', () => {
  function mountChatPanel() {
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addListener: vi.fn(), removeListener: vi.fn() })),
    )
    const conversation = toChatConversation(
      {
        id: 5,
        peer: { id: 2, nickname: '同学', avatarUrl: 'https://example.com/peer.png' },
        lastMessage: null,
        unreadCount: 1,
        lastMessageAt: null,
        createdAt: '2026-12-10T18:00:00',
      },
      1,
    )
    conversation.initialized = true
    conversation.messages = [
      toChatMessage(
        {
          id: 100,
          conversationId: 5,
          senderId: 2,
          receiverId: 1,
          clientMessageId: 'a',
          messageType: 'TEXT',
          content: '你好',
          itemId: null,
          item: null,
          readAt: null,
          createdAt: '2026-12-10T18:00:00',
        },
        1,
      ),
    ]
    return mount(ChatPanel, {
      props: {
        conversation,
        draft: '',
        selfName: 'Rel',
        selfAvatar: 'https://example.com/self.png',
        loading: false,
        failure: '',
        uploading: false,
        connectionLabel: '商品咨询',
      },
    })
  }

  it('收发消息分别展示双方头像，自己未设置头像或加载失败时显示昵称首字', async () => {
    const wrapper = mountChatPanel()
    const conversation = wrapper.props('conversation')
    const received = conversation.messages[0]
    await wrapper.setProps({
      conversation: {
        ...conversation,
        messages: [
          received,
          { ...received, id: '101', clientMessageId: 'b', sender: 'self', receiverId: 2 },
        ],
      },
    })
    const avatar = wrapper.get('.outgoing .self-avatar')
    expect(avatar.get('img').attributes('src')).toBe('https://example.com/self.png')
    await avatar.get('img').trigger('error')
    expect(avatar.text()).toBe('R')
    await wrapper.setProps({ selfAvatar: '' })
    expect(avatar.text()).toBe('R')
    expect(wrapper.get('.message-row .seller-avatar img').attributes('src')).toBe(
      'https://example.com/peer.png',
    )
    wrapper.unmount()
  })

  it('消息未显示或页面在后台不报告已读，消息可见后才报告边界', async () => {
    const wrapper = mountChatPanel()
    await flushPromises()
    expect(wrapper.emitted('visible')).toBeUndefined()
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 0,
      bottom: 100,
    } as DOMRect)
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    triggerIntersection?.()
    expect(wrapper.emitted('visible')).toBeUndefined()
    visibility.mockReturnValue('visible')
    triggerIntersection?.()
    expect(wrapper.emitted('visible')?.at(-1)).toEqual([100])
    wrapper.unmount()
  })
  it('在售商品可跳转真实详情，下架或已售商品卡片不提供链接且允许空价格', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/market/items/:id', name: 'item-detail', component: { template: '<div />' } },
      ],
    })
    await router.push('/')
    const wrapper = mount(ChatProductCard, {
      props: {
        product: {
          id: 42,
          title: '键盘',
          price: 20,
          image: '',
          available: true,
          status: 'ON_SALE',
        },
      },
      global: { plugins: [router] },
    })
    expect(wrapper.get('a').attributes('href')).toBe('/market/items/42')
    await wrapper.setProps({
      product: {
        id: 42,
        title: '商品已不可用',
        price: null,
        image: '',
        available: false,
        status: 'UNAVAILABLE',
      },
    })
    expect(wrapper.find('a').exists()).toBe(false)
    expect(wrapper.text()).toContain('商品已下架或不可用')
    expect(wrapper.text()).not.toContain('¥')
    wrapper.unmount()
  })
})
