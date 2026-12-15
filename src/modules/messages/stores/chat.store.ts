import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { chatApi } from '@/api/chat/chat.api'
import type {
  ChatConversationDto,
  ChatMessageDto,
  ChatReadDto,
  NoticePreviewDto,
  SendChatMessageDto,
} from '@/api/chat/chat.dto'
import { useAuthStore } from '@/modules/auth'
import { CHAT_MAX_LENGTH, NOTICE_PREVIEW_TIMEOUT } from '@/modules/messages/constants/chat'
import { noticeKey } from '@/modules/messages/model/notice.mapper'
import {
  chatTime,
  toChatConversation,
  toChatMessage,
  toChatProduct,
} from '@/modules/messages/model/chat.mapper'
import { connectChatSocket } from '@/modules/messages/services/chat-socket'
import type {
  ChatConnectionState,
  ChatConversation,
  ChatMessage,
} from '@/modules/messages/types/chat.types'
import { normalizeError } from '@/services/http/error'

export const useChatStore = defineStore('chat', () => {
  const auth = useAuthStore()
  const conversations = ref<ChatConversation[]>([])
  const messageCenterOpen = ref(false)
  const unreadCount = ref(0)
  const loading = ref(false)
  const opening = ref(false)
  const hasMoreConversations = ref(false)
  const listError = ref('')
  const actionError = ref('')
  const loadingMessages = ref<Record<string, boolean>>({})
  const messageErrors = ref<Record<string, string>>({})
  const connection = ref<ChatConnectionState>('disconnected')
  const sortedConversations = computed(() =>
    [...conversations.value].sort(
      (a, b) => b.updatedTime.localeCompare(a.updatedTime) || Number(b.id) - Number(a.id),
    ),
  )
  let epoch = 0
  let unreadRequest = 0
  let retryUnread = false
  let page = 0
  let stopSocket: (() => void) | undefined
  let pollTimer: ReturnType<typeof setInterval> | undefined
  let refreshTimer: ReturnType<typeof setTimeout> | undefined
  let syncing = false
  const pending = new Map<string, { conversationId: string; payload: SendChatMessageDto }>()
  const boundaries = new Map<string, { id: number; readAt: string }>()
  const readRequests = new Set<string>()
  const ownRead = new Map<string, number>()
  // 单独记录经 HTTP 连续拉取的边界，不能被先到达的实时消息跳过离线缺口。
  const syncCursors = new Map<string, number>()
  const explicitContexts = new Set<string>()
  // 预览独立于正式历史，不能占用游标、会话摘要或未读数。
  const previews = ref(new Map<string, { conversationId: string; message: ChatMessage }>())
  const previewTimers = new Map<string, ReturnType<typeof setTimeout>>()
  const confirmedNotices = new Set<string>()
  const detailRequests = new Map<string, Promise<ChatConversationDto>>()

  function removePreview(key: string): void {
    clearTimeout(previewTimers.get(key))
    previewTimers.delete(key)
    previews.value.delete(key)
  }
  function confirmNotice(dto: ChatMessageDto): void {
    if (dto.messageType !== 'NOTICE') return
    const key = noticeKey(dto)
    confirmedNotices.add(key)
    removePreview(key)
  }
  function receivePreview(dto: NoticePreviewDto): void {
    if (
      !auth.user ||
      dto?.messageType !== 'NOTICE' ||
      dto.receiverId !== auth.user.id ||
      dto.id != null
    )
      return
    const key = noticeKey(dto)
    if (confirmedNotices.has(key) || previews.value.has(key)) return
    previews.value.set(key, {
      conversationId: String(dto.conversationId),
      message: toChatMessage(dto, auth.user.id),
    })
    previewTimers.set(
      key,
      setTimeout(() => {
        removePreview(key)
        void synchronize()
      }, NOTICE_PREVIEW_TIMEOUT),
    )
  }

  function valid(current: number): boolean {
    return current === epoch && auth.isAuthenticated
  }
  function find(id: string): ChatConversation | undefined {
    return conversations.value.find((item) => item.id === id)
  }
  function stopRealtime(): void {
    document.removeEventListener('visibilitychange', onVisibility)
    stopSocket?.()
    stopSocket = undefined
    clearInterval(pollTimer)
    clearTimeout(refreshTimer)
    refreshTimer = undefined
    previewTimers.forEach((_, key) => removePreview(key))
  }
  watch(
    [() => auth.token, () => auth.user?.id],
    () => {
      epoch++
      stopRealtime()
      conversations.value = []
      unreadCount.value = 0
      retryUnread = false
      loading.value = false
      opening.value = false
      connection.value = 'disconnected'
      page = 0
      hasMoreConversations.value = false
      loadingMessages.value = {}
      messageErrors.value = {}
      actionError.value = ''
      listError.value = ''
      syncing = false
      pending.clear()
      boundaries.clear()
      readRequests.clear()
      ownRead.clear()
      syncCursors.clear()
      explicitContexts.clear()
      confirmedNotices.clear()
      detailRequests.clear()
    },
    { flush: 'sync' },
  )

  function upsert(dto: ChatConversationDto): ChatConversation {
    const incoming = toChatConversation(dto, auth.user!.id)
    const existing = find(incoming.id)
    if (dto.lastMessage && incoming.lastMessage) {
      confirmNotice(dto.lastMessage)
      applyBoundary(incoming.id, incoming.lastMessage)
      if (dto.lastMessage.id <= (ownRead.get(incoming.id) || 0)) incoming.unread = 0
    }
    if (!existing) {
      conversations.value.push(incoming)
      return conversations.value[conversations.value.length - 1]!
    }
    existing.peerName = incoming.peerName
    existing.peerAvatar = incoming.peerAvatar
    existing.isSystem = incoming.isSystem
    if ((incoming.lastMessage?.serverId || 0) >= (existing.lastMessage?.serverId || 0)) {
      existing.unread = incoming.unread
      if (incoming.lastMessage && existing.lastMessage?.serverId === incoming.lastMessage.serverId)
        incoming.lastMessage.readAt ??= existing.lastMessage.readAt
      existing.lastMessage = incoming.lastMessage
      existing.updatedTime = incoming.updatedTime
      existing.updatedAt = incoming.updatedAt
    }
    if (existing.initialized && dto.lastMessage?.messageType === 'NOTICE')
      mergeMessages(existing.id, [dto.lastMessage])
    if (!existing.product && incoming.product) existing.product = incoming.product
    return existing
  }

  function applyBoundary(conversationId: string, message: ChatMessage): void {
    const boundary = boundaries.get(`${conversationId}:${message.receiverId}`)
    if (boundary && message.serverId && message.serverId <= boundary.id && !message.readAt)
      message.readAt = boundary.readAt
  }

  /** HTTP 应答与 MESSAGE 推送可能乱序，按服务端 ID 和客户端幂等 ID 合并。 */
  function mergeMessages(id: string, dtos: ChatMessageDto[]): void {
    const conversation = find(id)
    if (!conversation || !auth.user) return
    for (const dto of dtos) {
      if (String(dto.conversationId) !== id) continue
      confirmNotice(dto)
      const message = toChatMessage(dto, auth.user.id)
      const index = conversation.messages.findIndex(
        (item) =>
          item.serverId === dto.id ||
          (!item.serverId &&
            item.sender === message.sender &&
            item.clientMessageId === dto.clientMessageId),
      )
      const previous = conversation.messages[index]
      if (!message.readAt && previous?.readAt) message.readAt = previous.readAt
      if (conversation.lastMessage?.serverId === dto.id)
        message.readAt ??= conversation.lastMessage.readAt
      applyBoundary(id, message)
      if (index >= 0) conversation.messages[index] = message
      else conversation.messages.push(message)
      if (message.sender === 'self') pending.delete(dto.clientMessageId)
      if ((conversation.lastMessage?.serverId || 0) <= dto.id) {
        conversation.lastMessage = message
        conversation.updatedTime = dto.createdAt
        conversation.updatedAt = message.time
      }
      if (message.product) {
        // 商品无快照：每次接口返回的新卡片同时更新缓存中的同商品卡片。
        for (const item of conversation.messages)
          if (item.product?.id === message.product.id) item.product = message.product
        if (conversation.product?.id === message.product.id || !conversation.product)
          conversation.product = message.product
      }
    }
    conversation.messages.sort((a, b) => {
      if (a.serverId && b.serverId) return a.serverId - b.serverId
      if (a.serverId) return -1
      if (b.serverId) return 1
      return a.createdAt.localeCompare(b.createdAt)
    })
    if (!explicitContexts.has(id)) {
      const latestProduct = [...conversation.messages]
        .reverse()
        .find((item) => item.product && item.delivery === 'sent')?.product
      if (latestProduct) conversation.product = latestProduct
    }
  }

  function applyRead(dto: ChatReadDto): void {
    const id = String(dto.conversationId)
    const key = `${id}:${dto.readerId}`
    const previous = boundaries.get(key)
    if (!previous || previous.id < dto.upToMessageId)
      boundaries.set(key, { id: dto.upToMessageId, readAt: dto.readAt })
    const conversation = find(id)
    if (conversation) {
      for (const message of conversation.messages) applyBoundary(id, message)
      if (conversation.lastMessage) applyBoundary(id, conversation.lastMessage)
    }
    if (dto.readerId === auth.user?.id) {
      ownRead.set(id, Math.max(ownRead.get(id) || 0, dto.upToMessageId))
      if (conversation && (conversation.lastMessage?.serverId || 0) <= dto.upToMessageId)
        conversation.unread = 0
    }
  }

  async function refreshUnread(): Promise<void> {
    if (!auth.isAuthenticated) return
    const current = epoch
    const request = ++unreadRequest
    try {
      const result = await chatApi.unread()
      if (!valid(current) || request !== unreadRequest) return
      unreadCount.value = result.unreadCount
      retryUnread = false
    } catch {
      // 保留上次成功的数量，下一轮轮询重试，不影响会话列表。
      if (valid(current) && request === unreadRequest) retryUnread = true
    }
  }
  function scheduleRefresh(): void {
    if (refreshTimer) return
    refreshTimer = setTimeout(() => {
      refreshTimer = undefined
      if (messageCenterOpen.value && loading.value) scheduleRefresh()
      else if (messageCenterOpen.value) void refreshList()
      else void refreshUnread()
    }, 200)
  }
  async function refreshList(more = false): Promise<void> {
    if (!auth.isAuthenticated || loading.value) return
    const current = epoch
    if (!more) {
      clearTimeout(refreshTimer)
      refreshTimer = undefined
    }
    loading.value = true
    listError.value = ''
    const unread = refreshUnread()
    try {
      const nextPage = more ? page + 1 : 1
      const result = await chatApi.conversations(nextPage)
      if (!valid(current)) return
      result.data.forEach(upsert)
      page = more ? nextPage : Math.max(1, page)
      hasMoreConversations.value = page < result.totalPage
    } catch (error) {
      if (valid(current)) listError.value = normalizeError(error).message
    } finally {
      if (valid(current)) loading.value = false
    }
    await unread
  }

  async function openItem(itemId: number): Promise<string | null> {
    if (!auth.isAuthenticated || opening.value) return null
    const current = epoch
    opening.value = true
    actionError.value = ''
    try {
      const result = await chatApi.open(itemId)
      if (!valid(current)) return null
      const conversation = upsert(result.conversation)
      conversation.product = toChatProduct(result.item)
      explicitContexts.add(conversation.id)
      return conversation.id
    } catch (error) {
      if (valid(current)) actionError.value = normalizeError(error).message
      return null
    } finally {
      if (valid(current)) opening.value = false
    }
  }

  async function loadConversation(id: string): Promise<void> {
    if (!auth.isAuthenticated || loadingMessages.value[id]) return
    if (!/^[1-9]\d*$/.test(id)) {
      messageErrors.value[id] = '会话不存在，请从商品详情重新发起咨询。'
      return
    }
    const current = epoch
    loadingMessages.value[id] = true
    messageErrors.value[id] = ''
    try {
      const detail = await chatApi.conversation(Number(id))
      if (!valid(current)) return
      const conversation = upsert(detail)
      if (conversation.initialized) await catchUp(id)
      if (!valid(current)) return
      const result = await chatApi.messages(Number(id))
      if (!valid(current)) return
      mergeMessages(id, result.items)
      if (!conversation.initialized) {
        conversation.beforeId = result.nextCursor
        conversation.hasMore = result.hasMore
        syncCursors.set(id, Math.max(0, ...result.items.map((item) => item.id)))
      }
      conversation.initialized = true
    } catch (error) {
      if (valid(current)) messageErrors.value[id] = normalizeError(error).message
    } finally {
      if (valid(current)) loadingMessages.value[id] = false
    }
  }

  async function loadOlder(id: string): Promise<void> {
    const conversation = find(id)
    if (!conversation?.hasMore || !conversation.beforeId || loadingMessages.value[id]) return
    const current = epoch
    loadingMessages.value[id] = true
    messageErrors.value[id] = ''
    try {
      const result = await chatApi.messages(Number(id), {
        beforeId: conversation.beforeId,
        size: 20,
      })
      if (!valid(current)) return
      mergeMessages(id, result.items)
      conversation.beforeId = result.nextCursor
      conversation.hasMore = result.hasMore
    } catch (error) {
      if (valid(current)) messageErrors.value[id] = normalizeError(error).message
    } finally {
      if (valid(current)) loadingMessages.value[id] = false
    }
  }

  async function catchUp(id: string): Promise<void> {
    const conversation = find(id)
    if (!conversation?.initialized) return
    const current = epoch
    let afterId = syncCursors.get(id) || 0
    if (afterId) {
      while (valid(current)) {
        const result = await chatApi.messages(Number(id), { afterId, size: 100 })
        if (!valid(current)) return
        mergeMessages(id, result.items)
        syncCursors.set(id, Math.max(afterId, ...result.items.map((item) => item.id)))
        if (!result.hasMore || !result.nextCursor || result.nextCursor <= afterId) break
        afterId = result.nextCursor
      }
    } else {
      // 上次为空的会话没有可用的正数 afterId，从最近页向前补齐。
      let beforeId: number | undefined
      let newest = 0
      while (valid(current)) {
        const result = await chatApi.messages(Number(id), {
          size: 100,
          ...(beforeId ? { beforeId } : {}),
        })
        if (!valid(current)) return
        mergeMessages(id, result.items)
        newest = Math.max(newest, ...result.items.map((item) => item.id))
        if (!result.hasMore || !result.nextCursor || result.nextCursor === beforeId) break
        beforeId = result.nextCursor
      }
      syncCursors.set(id, newest)
    }
    // 补拉不能刷新旧消息的已读状态；刷新到缓存中最早一条，覆盖当前可见的历史页。
    const earliest = Math.min(
      ...conversation.messages.filter((item) => item.serverId).map((item) => item.serverId!),
    )
    let beforeId: number | undefined
    while (valid(current)) {
      const recent = await chatApi.messages(
        Number(id),
        beforeId ? { beforeId, size: 20 } : { size: 20 },
      )
      if (!valid(current)) return
      mergeMessages(id, recent.items)
      if (
        !recent.hasMore ||
        !recent.nextCursor ||
        recent.nextCursor <= earliest ||
        recent.nextCursor === beforeId
      )
        break
      beforeId = recent.nextCursor
    }
  }

  async function synchronize(): Promise<void> {
    if (!messageCenterOpen.value) return refreshUnread()
    if (syncing || !auth.isAuthenticated) return
    const current = epoch
    syncing = true
    try {
      await refreshList()
      if (!valid(current) || !messageCenterOpen.value) return
      await Promise.all(
        conversations.value
          .filter((item) => item.initialized)
          .map(async (item) => {
            try {
              await catchUp(item.id)
              if (valid(current)) messageErrors.value[item.id] = ''
            } catch (error) {
              if (valid(current)) messageErrors.value[item.id] = normalizeError(error).message
            }
          }),
      )
    } finally {
      if (valid(current)) syncing = false
    }
  }

  async function receiveMessage(dto: ChatMessageDto): Promise<void> {
    const current = epoch
    const id = String(dto.conversationId)
    if (dto.messageType === 'NOTICE' && dto.receiverId !== auth.user?.id) return
    confirmNotice(dto)
    try {
      if (!find(id)) {
        let request = detailRequests.get(id)
        if (!request) {
          request = chatApi.conversation(dto.conversationId)
          detailRequests.set(id, request)
        }
        const detail = await request
        if (!valid(current)) return
        if (!find(id)) upsert(detail)
      }
      mergeMessages(id, [dto])
    } catch (error) {
      if (valid(current)) listError.value = normalizeError(error).message
    } finally {
      if (valid(current)) detailRequests.delete(id)
    }
  }
  function onVisibility(): void {
    if (document.visibilityState === 'visible') void synchronize()
  }
  function startRealtime(): void {
    stopRealtime()
    if (!auth.isAuthenticated) return
    const current = epoch
    document.addEventListener('visibilitychange', onVisibility)
    if (!messageCenterOpen.value) scheduleRefresh()
    stopSocket = connectChatSocket({
      onState: (state) => {
        if (valid(current)) connection.value = state
      },
      onReady: () => {
        if (!valid(current)) return
        if (messageCenterOpen.value) void synchronize()
        else scheduleRefresh()
      },
      onEvent: (event) => {
        if (!valid(current)) return
        if (event.type === 'NOTICE_PREVIEW') {
          if (messageCenterOpen.value) receivePreview(event.data)
          return
        }
        if (event.type === 'MESSAGE') {
          if (!event.data || !Number.isSafeInteger(event.data.id) || event.data.id <= 0) return
          if (messageCenterOpen.value) void receiveMessage(event.data)
          else if (event.data.receiverId !== auth.user?.id) return
          else confirmNotice(event.data)
        } else if (event.type === 'READ') {
          if (!messageCenterOpen.value && event.data.readerId !== auth.user?.id) return
          applyRead(event.data)
        } else return
        scheduleRefresh()
      },
      onError: (error) => {
        if (!valid(current)) return
        if (error.code === 'AUTH_NOT_LOGIN') auth.clearSession()
      },
    })
    pollTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (connection.value !== 'connected') void synchronize()
      else if (retryUnread) void refreshUnread()
    }, 15_000)
  }

  async function deliver(clientMessageId: string): Promise<void> {
    const request = pending.get(clientMessageId)
    if (!request) return
    const current = epoch
    const conversation = find(request.conversationId)
    const message = conversation?.messages.find(
      (item) => item.clientMessageId === clientMessageId && item.sender === 'self',
    )
    if (!message || conversation?.isSystem || !auth.isAuthenticated) return
    message.delivery = 'sending'
    message.failure = undefined
    try {
      // HTTP 负责可靠发送，WebSocket 负责实时推送；两条返回路径都通过同一合并函数。
      const result = await chatApi.send(Number(request.conversationId), request.payload)
      if (!valid(current)) return
      mergeMessages(request.conversationId, [result])
      scheduleRefresh()
    } catch (error) {
      if (!valid(current)) return
      const remaining = conversation?.messages.find(
        (item) => item.clientMessageId === clientMessageId && item.sender === 'self',
      )
      // 可能已收到 MESSAGE，随后 HTTP 超时，不能把已入库消息倒退为失败。
      if (remaining && !remaining.serverId) {
        remaining.delivery = 'failed'
        remaining.failure = normalizeError(error).message
      }
    }
  }

  function send(
    id: string,
    content: { type: 'TEXT'; text: string } | { type: 'ITEM' } | { type: 'IMAGE'; url: string },
  ): boolean {
    const conversation = find(id)
    if (!auth.isAuthenticated || !conversation || conversation.isSystem) return false
    const text = content.type === 'TEXT' ? content.text.trim() : ''
    if (content.type === 'TEXT' && (!text || text.length > CHAT_MAX_LENGTH)) return false
    if (content.type === 'ITEM' && !conversation.product?.available) return false
    if (
      content.type === 'IMAGE' &&
      (!/^https?:\/\//i.test(content.url) || content.url.length > 2048)
    )
      return false
    const clientMessageId = crypto.randomUUID()
    const payload: SendChatMessageDto =
      content.type === 'ITEM'
        ? { clientMessageId, messageType: 'ITEM', itemId: conversation.product!.id }
        : {
            clientMessageId,
            messageType: content.type,
            content: content.type === 'IMAGE' ? content.url : text,
          }
    const createdAt = new Date().toISOString()
    conversation.messages.push({
      id: `pending-${clientMessageId}`,
      serverId: null,
      clientMessageId,
      sender: 'self',
      receiverId: conversation.peerId,
      type: content.type,
      text,
      image: content.type === 'IMAGE' ? content.url : '',
      time: chatTime(createdAt),
      createdAt,
      readAt: null,
      delivery: 'sending',
      ...(content.type === 'ITEM' && conversation.product
        ? { product: { ...conversation.product } }
        : {}),
    })
    pending.set(clientMessageId, { conversationId: id, payload })
    void deliver(clientMessageId)
    return true
  }
  function retry(clientMessageId: string): void {
    const entry = pending.get(clientMessageId)
    const message =
      entry &&
      find(entry.conversationId)?.messages.find(
        (item) => item.clientMessageId === clientMessageId && item.sender === 'self',
      )
    if (message?.delivery === 'failed') void deliver(clientMessageId)
  }

  async function markVisibleRead(id: string, upToMessageId: number): Promise<void> {
    if (!auth.isAuthenticated || !upToMessageId || upToMessageId <= (ownRead.get(id) || 0)) return
    const key = `${id}:${upToMessageId}`
    if (readRequests.has(key)) return
    readRequests.add(key)
    const current = epoch
    try {
      const result = await chatApi.read(Number(id), upToMessageId)
      if (!valid(current)) return
      applyRead(result)
      scheduleRefresh()
    } catch (error) {
      if (valid(current)) actionError.value = normalizeError(error).message
    } finally {
      if (valid(current)) readRequests.delete(key)
    }
  }

  return {
    conversations: sortedConversations,
    noticePreviews: computed(() => Array.from(previews.value.values())),
    messageCenterOpen,
    unreadCount,
    loading,
    opening,
    hasMoreConversations,
    listError,
    actionError,
    loadingMessages,
    messageErrors,
    connection,
    refreshList,
    openItem,
    loadConversation,
    loadOlder,
    synchronize,
    startRealtime,
    stopRealtime,
    send,
    retry,
    markVisibleRead,
  }
})
