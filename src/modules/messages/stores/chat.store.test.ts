import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { chatApi } from '@/api/chat/chat.api'
import type { ChatConversationDto, ChatMessageDto, ChatReadDto } from '@/api/chat/chat.dto'
import { useAuthStore } from '@/modules/auth'
import { connectChatSocket } from '@/modules/messages/services/chat-socket'
import { useChatStore } from './chat.store'
import { NOTICE_PREVIEW_TIMEOUT } from '../constants/chat'

vi.mock('@/api/chat/chat.api', () => ({
  chatApi: {
    open: vi.fn(),
    conversations: vi.fn(),
    conversation: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
    read: vi.fn(),
    unread: vi.fn(),
  },
}))
vi.mock('@/modules/messages/services/chat-socket', () => ({
  connectChatSocket: vi.fn(() => vi.fn()),
}))
const item = {
  id: 42,
  title: '键盘',
  coverUrl: null,
  price: 20,
  status: 'ON_SALE',
  available: true,
}
const dto: ChatConversationDto = {
  id: 5,
  peer: { id: 2, nickname: '林同学', avatarUrl: null },
  unreadCount: 2,
  lastMessage: null,
  lastMessageAt: null,
  createdAt: '2026-12-10T18:00:00',
}
function message(id: number, overrides: Partial<ChatMessageDto> = {}): ChatMessageDto {
  return {
    id,
    conversationId: 5,
    senderId: 2,
    receiverId: 1,
    clientMessageId: `m-${id}`,
    messageType: 'TEXT',
    content: `消息${id}`,
    itemId: null,
    readAt: null,
    createdAt: '2026-12-10T18:01:00',
    item: null,
    ...overrides,
  }
}
function eventHandlers() {
  return vi.mocked(connectChatSocket).mock.calls.at(-1)![0]
}
let store: ReturnType<typeof useChatStore>

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  setActivePinia(createPinia())
  const auth = useAuthStore()
  auth.token = 'token'
  auth.user = {
    id: 1,
    username: null,
    displayName: '我',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  vi.mocked(chatApi.open).mockResolvedValue({ conversation: dto, item })
  vi.mocked(chatApi.conversation).mockResolvedValue(dto)
  vi.mocked(chatApi.conversations).mockResolvedValue({
    success: true,
    message: null,
    errorCode: null,
    data: [dto],
    pageNo: 1,
    pageSize: 20,
    totalPage: 1,
    totalCount: 1,
  })
  vi.mocked(chatApi.messages).mockResolvedValue({ items: [], hasMore: false, nextCursor: null })
  vi.mocked(chatApi.unread).mockResolvedValue({ unreadCount: 2 })
  vi.mocked(connectChatSocket).mockReturnValue(vi.fn())
  store = useChatStore()
  store.messageCenterOpen = true
})
afterEach(() => {
  store.stopRealtime()
  vi.useRealTimers()
})

describe('真实聊天会话与并发消息', () => {
  const notice = message(30, {
    messageType: 'NOTICE',
    noticeType: 'SYSTEM_ANNOUNCEMENT',
    content: '维护提醒',
  })
  const preview = { ...notice, messageType: 'NOTICE' as const, id: null }
  const system = {
    ...dto,
    peer: { ...dto.peer, role: 'SYSTEM' },
    lastMessage: notice,
    unreadCount: 1,
  }
  it('陌生会话预览不请求详情，正式帧合并重复通知并禁止发送', async () => {
    vi.mocked(chatApi.conversation).mockResolvedValue(system)
    store.startRealtime()
    const { onEvent } = eventHandlers()
    onEvent({ type: 'NOTICE_PREVIEW', data: preview })
    onEvent({ type: 'NOTICE_PREVIEW', data: { ...preview, id: undefined } })
    expect(store.noticePreviews).toHaveLength(1)
    expect(store.noticePreviews[0].message.serverId).toBeNull()
    expect(store.conversations).toHaveLength(0)
    expect(chatApi.conversation).not.toHaveBeenCalled()
    expect(chatApi.read).not.toHaveBeenCalled()
    expect(store.unreadCount).toBe(0)
    onEvent({ type: 'MESSAGE', data: notice })
    onEvent({ type: 'MESSAGE', data: notice })
    onEvent({ type: 'NOTICE_PREVIEW', data: preview })
    await flushPromises()
    expect(chatApi.conversation).toHaveBeenCalledExactlyOnceWith(5)
    expect(store.noticePreviews).toHaveLength(0)
    expect(store.conversations[0]).toMatchObject({
      isSystem: true,
      peerName: dto.peer.nickname,
      unread: 1,
    })
    expect(store.conversations[0].messages).toHaveLength(1)
    expect(store.send('5', { type: 'TEXT', text: '测试' })).toBe(false)
    expect(store.send('5', { type: 'IMAGE', url: 'https://example.com/a' })).toBe(false)
    expect(store.send('5', { type: 'ITEM' })).toBe(false)
    expect(chatApi.send).not.toHaveBeenCalled()
  })
  it('预览按会话和发送者隔离，超时从正式游标补拉，跨端已读不倒退', async () => {
    vi.mocked(chatApi.conversation).mockResolvedValue({ ...system, lastMessage: null })
    vi.mocked(chatApi.messages).mockResolvedValueOnce({
      items: [message(20)],
      hasMore: false,
      nextCursor: 20,
    })
    await store.loadConversation('5')
    store.startRealtime()
    const { onEvent } = eventHandlers()
    onEvent({ type: 'NOTICE_PREVIEW', data: preview })
    onEvent({ type: 'NOTICE_PREVIEW', data: { ...preview, conversationId: 6 } })
    onEvent({ type: 'NOTICE_PREVIEW', data: { ...preview, senderId: 7 } })
    expect(store.noticePreviews).toHaveLength(3)
    onEvent({
      type: 'READ',
      data: {
        conversationId: 5,
        readerId: 1,
        upToMessageId: 30,
        updatedCount: 0,
        readAt: '2026-12-10T18:10:00',
      },
    })
    vi.mocked(chatApi.messages).mockResolvedValue({
      items: [notice],
      nextCursor: 30,
      hasMore: false,
    })
    vi.mocked(chatApi.conversations).mockResolvedValue({
      success: true,
      message: null,
      errorCode: null,
      data: [system],
      pageNo: 1,
      pageSize: 20,
      totalCount: 1,
      totalPage: 1,
    })
    await vi.advanceTimersByTimeAsync(200)
    expect(store.noticePreviews).toHaveLength(2)
    expect(store.conversations[0].unread).toBe(0)
    await vi.advanceTimersByTimeAsync(NOTICE_PREVIEW_TIMEOUT)
    expect(store.noticePreviews).toHaveLength(0)
    expect(chatApi.messages).toHaveBeenCalledWith(5, { afterId: 20, size: 100 })
    onEvent({ type: 'MESSAGE', data: notice })
    onEvent({ type: 'NOTICE_PREVIEW', data: preview })
    expect(store.noticePreviews).toHaveLength(0)
    expect(store.conversations[0].messages.map((item) => item.serverId)).toEqual([20, 30])
    expect(store.conversations[0].lastMessage?.readAt).toBe('2026-12-10T18:10:00')
  })
  it('离开消息中心后合并新消息提醒，跨端已读清零，只查询总数', async () => {
    store.startRealtime()
    store.messageCenterOpen = false
    const handlers = eventHandlers()
    handlers.onEvent({ type: 'MESSAGE', data: message(1) })
    handlers.onEvent({ type: 'MESSAGE', data: message(2) })
    await vi.advanceTimersByTimeAsync(200)
    expect(chatApi.unread).toHaveBeenCalledTimes(1)
    expect(store.unreadCount).toBe(2)

    vi.mocked(chatApi.unread).mockResolvedValue({ unreadCount: 0 })
    handlers.onEvent({
      type: 'READ',
      data: {
        conversationId: 5,
        readerId: 1,
        upToMessageId: 2,
        updatedCount: 2,
        readAt: '2026-12-10T18:03:00',
      },
    })
    await vi.advanceTimersByTimeAsync(200)
    expect(store.unreadCount).toBe(0)
    expect(chatApi.conversations).not.toHaveBeenCalled()
    expect(chatApi.conversation).not.toHaveBeenCalled()
    expect(chatApi.messages).not.toHaveBeenCalled()
  })
  it('未读请求失败后保留原数量并重试，迟到的旧响应不能覆盖最新数量', async () => {
    store.messageCenterOpen = false
    store.startRealtime()
    eventHandlers().onState('connected')
    await vi.advanceTimersByTimeAsync(200)
    vi.mocked(chatApi.unread).mockRejectedValueOnce(new Error('timeout'))
    await store.synchronize()
    expect(store.unreadCount).toBe(2)
    vi.mocked(chatApi.unread).mockResolvedValue({ unreadCount: 3 })
    await vi.advanceTimersByTimeAsync(15_000)
    expect(store.unreadCount).toBe(3)

    let resolveOld!: (value: { unreadCount: number }) => void
    vi.mocked(chatApi.unread).mockReturnValueOnce(new Promise((resolve) => (resolveOld = resolve)))
    const oldRequest = store.synchronize()
    vi.mocked(chatApi.unread).mockResolvedValue({ unreadCount: 0 })
    await store.synchronize()
    resolveOld({ unreadCount: 5 })
    await oldRequest
    expect(store.unreadCount).toBe(0)
  })
  it('重新进入会话刷新已缓存旧消息的已读状态', async () => {
    const outgoing = message(20, { senderId: 1, receiverId: 2 })
    vi.mocked(chatApi.messages).mockResolvedValueOnce({
      items: [outgoing],
      hasMore: false,
      nextCursor: 20,
    })
    await store.loadConversation('5')
    expect(store.conversations[0]?.messages[0]?.readAt).toBeNull()
    vi.mocked(chatApi.messages)
      .mockResolvedValueOnce({ items: [], nextCursor: null, hasMore: false })
      .mockResolvedValue({
        items: [{ ...outgoing, readAt: '2026-12-10T18:05:00' }],
        nextCursor: 20,
        hasMore: false,
      })
    await store.loadConversation('5')
    expect(store.conversations[0]?.messages[0]?.readAt).toBe('2026-12-10T18:05:00')
  })
  it('打开会话由后端复用，不自动发送商品，切换商品不清空消息', async () => {
    expect(store.conversations).toHaveLength(0)
    expect(await store.openItem(42)).toBe('5')
    await store.loadConversation('5')
    store.send('5', { type: 'TEXT', text: '你好' })
    vi.mocked(chatApi.open).mockResolvedValue({ conversation: dto, item: { ...item, id: 43 } })
    await store.openItem(43)
    expect(store.conversations).toHaveLength(1)
    expect(store.conversations[0]?.product?.id).toBe(43)
    expect(chatApi.send).toHaveBeenCalledTimes(1)
  })
  it('加载消息不会自动上报已读；历史分页按游标合并并保持 ID 升序', async () => {
    vi.mocked(chatApi.messages).mockResolvedValueOnce({
      items: [message(20), message(21)],
      hasMore: true,
      nextCursor: 20,
    })
    await store.loadConversation('5')
    expect(chatApi.read).not.toHaveBeenCalled()
    vi.mocked(chatApi.messages).mockResolvedValueOnce({
      items: [message(18), message(19)],
      hasMore: false,
      nextCursor: 18,
    })
    await store.loadOlder('5')
    expect(chatApi.messages).toHaveBeenLastCalledWith(5, { beforeId: 20, size: 20 })
    expect(store.conversations[0]?.messages.map((m) => m.serverId)).toEqual([18, 19, 20, 21])
    const read: ChatReadDto = {
      conversationId: 5,
      readerId: 1,
      upToMessageId: 21,
      readAt: '2026-12-10T18:02:00',
      updatedCount: 4,
    }
    vi.mocked(chatApi.read).mockResolvedValue(read)
    await store.markVisibleRead('5', 21)
    await store.markVisibleRead('5', 21)
    expect(chatApi.read).toHaveBeenCalledTimes(1)
  })
  it('HTTP 超时后重试使用相同幂等 ID 和原载荷，实时推送先到也不会重复或误判失败', async () => {
    await store.openItem(42)
    vi.mocked(chatApi.send).mockRejectedValueOnce(new Error('timeout'))
    store.send('5', { type: 'TEXT', text: '你好' })
    await flushPromises()
    const payload = vi.mocked(chatApi.send).mock.calls[0]![1]
    expect(store.conversations[0]?.messages[0]?.delivery).toBe('failed')
    let resolveSend!: (value: ChatMessageDto) => void
    vi.mocked(chatApi.send).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSend = resolve
      }),
    )
    store.retry(payload.clientMessageId)
    expect(vi.mocked(chatApi.send).mock.calls[1]![1]).toEqual(payload)
    store.startRealtime()
    const saved = message(100, {
      senderId: 1,
      receiverId: 2,
      clientMessageId: payload.clientMessageId,
      content: '你好',
    })
    eventHandlers().onEvent({ type: 'MESSAGE', data: saved })
    resolveSend(saved)
    await flushPromises()
    expect(store.conversations[0]?.messages).toHaveLength(1)
    expect(store.conversations[0]?.messages[0]?.serverId).toBe(100)
    expect(store.conversations[0]?.messages[0]?.delivery).toBe('sent')
  })
  it('READ 先于 MESSAGE 时应用接收方边界，乱序推送不倒退最后消息', async () => {
    await store.openItem(42)
    store.startRealtime()
    const handlers = eventHandlers()
    handlers.onEvent({
      type: 'READ',
      data: {
        conversationId: 5,
        readerId: 2,
        upToMessageId: 101,
        updatedCount: 1,
        readAt: '2026-12-10T18:03:00',
      },
    })
    handlers.onEvent({ type: 'MESSAGE', data: message(102) })
    handlers.onEvent({ type: 'MESSAGE', data: message(101, { senderId: 1, receiverId: 2 }) })
    await flushPromises()
    expect(store.conversations[0]?.messages.map((m) => m.serverId)).toEqual([101, 102])
    expect(store.conversations[0]?.messages[0]?.readAt).toBe('2026-12-10T18:03:00')
    expect(store.conversations[0]?.lastMessage?.serverId).toBe(102)
  })
  it('断线期间消息分多页补拉，先到达的实时消息不能跳过缺口', async () => {
    vi.mocked(chatApi.messages).mockResolvedValueOnce({
      items: [message(10)],
      nextCursor: 10,
      hasMore: false,
    })
    await store.loadConversation('5')
    store.startRealtime()
    eventHandlers().onEvent({ type: 'MESSAGE', data: message(50) })
    vi.mocked(chatApi.messages)
      .mockResolvedValueOnce({ items: [message(11), message(12)], nextCursor: 12, hasMore: true })
      .mockResolvedValueOnce({ items: [message(13), message(50)], nextCursor: 50, hasMore: false })
      .mockResolvedValueOnce({ items: [message(50)], nextCursor: 50, hasMore: false })
    await store.synchronize()
    expect(vi.mocked(chatApi.messages).mock.calls.slice(1, 3)).toEqual([
      [5, { afterId: 10, size: 100 }],
      [5, { afterId: 12, size: 100 }],
    ])
    expect(store.conversations[0]?.messages.map((m) => m.serverId)).toEqual([10, 11, 12, 13, 50])
  })
  it('切换账号清空缓存和在途结果，旧响应不能重新写入新账号', async () => {
    let resolveOpen!: (value: Awaited<ReturnType<typeof chatApi.open>>) => void
    vi.mocked(chatApi.open).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOpen = resolve
      }),
    )
    const opening = store.openItem(42)
    useAuthStore().clearSession()
    resolveOpen({ conversation: dto, item })
    expect(await opening).toBeNull()
    expect(store.conversations).toHaveLength(0)
    expect(store.unreadCount).toBe(0)
  })
  it('不可用商品禁止发送，服务端更新商品后历史卡片同步显示最新信息', async () => {
    vi.mocked(chatApi.messages).mockResolvedValueOnce({
      items: [message(1, { messageType: 'ITEM', item })],
      nextCursor: 1,
      hasMore: false,
    })
    await store.loadConversation('5')
    store.startRealtime()
    eventHandlers().onEvent({
      type: 'MESSAGE',
      data: message(2, {
        messageType: 'ITEM',
        item: { ...item, title: null, price: null, available: false, status: 'UNAVAILABLE' },
      }),
    })
    await flushPromises()
    expect(store.conversations[0]?.messages[0]?.product?.available).toBe(false)
    expect(store.send('5', { type: 'ITEM' })).toBe(false)
    expect(store.send('5', { type: 'TEXT', text: ' '.repeat(3) })).toBe(false)
    expect(store.send('5', { type: 'TEXT', text: 'a'.repeat(4001) })).toBe(false)
    expect(chatApi.send).not.toHaveBeenCalled()
  })
})
