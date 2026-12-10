import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { useAuthStore } from '@/modules/auth'
import { assistantApi } from '@/api/assistant/assistant.api'
import { ApiError, normalizeError } from '@/services/http/error'
import { ASSISTANT_INPUT_LIMIT } from '@/modules/assistant/constants/assistant'
import {
  emptyAssistantConversation,
  toAssistantConversation,
  toAssistantMessage,
  toClarification,
} from '@/modules/assistant/model/assistant.mapper'
import type {
  AssistantConversation,
  AssistantMessage,
} from '@/modules/assistant/types/assistant.types'

export function useAssistantConversations(open: Ref<boolean> = ref(true)) {
  const auth = useAuthStore()
  const initial = emptyAssistantConversation()
  const conversations = ref<AssistantConversation[]>([initial])
  const activeId = ref(initial.id)
  const listLoading = ref(false)
  const listError = ref('')
  const listPage = ref(0)
  const listHasMore = ref(false)
  const streams = new Map<string, AbortController>()
  const historyRequests = new Map<string, AbortController>()
  let epoch = 0
  const activeConversation = computed(() =>
    conversations.value.find((item) => item.id === activeId.value)!,
  )
  const sortedConversations = computed(() =>
    [...conversations.value].sort((a, b) => b.updatedAt - a.updatedAt),
  )
  const draft = computed({
    get: () => activeConversation.value.draft,
    set: (value: string) => {
      activeConversation.value.draft = value.slice(0, ASSISTANT_INPUT_LIMIT)
    },
  })
  const canSend = computed(
    () =>
      auth.isAuthenticated &&
      !!draft.value.trim() &&
      !activeConversation.value.streaming &&
      !activeConversation.value.loading &&
      !activeConversation.value.deleting,
  )
  function valid(captured: number): boolean {
    return captured === epoch && auth.isAuthenticated
  }

  async function loadMessages(
    conversation = activeConversation.value,
    older = false,
  ): Promise<void> {
    if (
      !auth.isAuthenticated ||
      !conversation.serverId ||
      conversation.streaming ||
      conversation.loading ||
      conversation.deleting
    )
      return
    if (older && (!conversation.hasMore || !conversation.cursor)) return
    const captured = epoch
    const controller = new AbortController()
    historyRequests.set(conversation.id, controller)
    conversation.loading = true
    conversation.error = ''
    try {
      const result = await assistantApi.messages(
        conversation.serverId,
        older ? conversation.cursor! : undefined,
        controller.signal,
      )
      if (!valid(captured) || controller.signal.aborted) return
      const messages = result.items.map(toAssistantMessage)
      if (older) {
        const ids = new Set(conversation.messages.map((item) => item.id))
        conversation.messages.unshift(...messages.filter((item) => !ids.has(item.id)))
      } else {
        conversation.messages = messages
        // 历史 TOOL 不等于仍在等待澄清；仅保留本次实时 ask 确认的等待状态。
        if (
          conversation.pendingAsk &&
          !messages.some(
            (item) => item.clarification?.toolCallId === conversation.pendingAsk?.toolCallId,
          )
        ) {
          conversation.messages.push({
            id: `ask-${conversation.pendingAsk.toolCallId}`,
            role: 'tool',
            content: conversation.pendingAsk.question,
            clarification: conversation.pendingAsk,
          })
        }
      }
      conversation.cursor = result.nextCursor
      conversation.hasMore = result.hasMore
      conversation.initialized = true
    } catch (error) {
      if (valid(captured) && !controller.signal.aborted)
        conversation.error = normalizeError(error).message
    } finally {
      if (valid(captured)) conversation.loading = false
      if (historyRequests.get(conversation.id) === controller)
        historyRequests.delete(conversation.id)
    }
  }

  async function loadConversations(more = false): Promise<void> {
    if (!auth.isAuthenticated || listLoading.value || (more && !listHasMore.value)) return
    const captured = epoch
    listLoading.value = true
    listError.value = ''
    try {
      const result = await assistantApi.conversations(more ? listPage.value + 1 : 1)
      if (!valid(captured)) return
      for (const row of result.data) {
        const existing = conversations.value.find((item) => item.serverId === row.id)
        if (existing) {
          existing.title = row.title
          existing.updatedAt = Math.max(existing.updatedAt, new Date(row.updateTime).getTime() || 0)
        } else conversations.value.push(toAssistantConversation(row))
      }
      listPage.value = result.pageNo
      listHasMore.value = result.pageNo < result.totalPage
    } catch (error) {
      if (valid(captured)) listError.value = normalizeError(error).message
    } finally {
      if (valid(captured)) listLoading.value = false
    }
  }

  function newConversation(): void {
    const empty = conversations.value.find(
      (item) => !item.serverId && !item.messages.length && !item.draft.trim() && !item.streaming,
    )
    const next = empty ?? emptyAssistantConversation()
    if (!empty) conversations.value.unshift(next)
    activeId.value = next.id
  }
  function selectConversation(id: string): void {
    const conversation = conversations.value.find((item) => item.id === id)
    if (!conversation) return
    activeId.value = id
    if (!conversation.initialized) void loadMessages(conversation)
  }

  async function stop(conversation = activeConversation.value): Promise<boolean> {
    if (!conversation.serverId || conversation.stopping) return false
    const captured = epoch
    conversation.stopping = true
    try {
      await assistantApi.interrupt(conversation.serverId)
      if (!valid(captured)) return false
      streams.get(conversation.id)?.abort()
      conversation.pendingAsk = null
      return true
    } catch (error) {
      if (valid(captured)) conversation.error = normalizeError(error).message
      return false
    } finally {
      if (valid(captured)) conversation.stopping = false
    }
  }

  async function deleteConversation(id: string): Promise<void> {
    const conversation = conversations.value.find((item) => item.id === id)
    if (
      !conversation ||
      conversation.deleting ||
      (conversation.streaming && !conversation.serverId)
    )
      return
    const captured = epoch
    if ((conversation.streaming || conversation.pendingAsk) && !(await stop(conversation))) return
    conversation.deleting = true
    try {
      if (conversation.serverId) await assistantApi.delete(conversation.serverId)
      if (!valid(captured) && conversation.serverId) return
      historyRequests.get(id)?.abort()
      conversations.value = conversations.value.filter((item) => item.id !== id)
      if (!conversations.value.length) conversations.value.push(emptyAssistantConversation())
      if (activeId.value === id) selectConversation(sortedConversations.value[0]!.id)
    } catch (error) {
      if (valid(captured)) conversation.error = normalizeError(error).message
    } finally {
      conversation.deleting = false
    }
  }

  async function reconcile(
    conversation: AssistantConversation,
    user: AssistantMessage,
    reply: AssistantMessage,
    oldIds: Set<number>,
    captured: number,
  ): Promise<boolean> {
    if (!conversation.serverId) return false
    const page = await assistantApi.messages(conversation.serverId)
    if (!valid(captured) || conversation.deleting || !conversations.value.includes(conversation))
      return false
    const persisted = page.items.map(toAssistantMessage)
    const savedUser = persisted.find(
      (item) =>
        item.role === 'user' && item.content.trim() === user.content && !oldIds.has(item.serverId!),
    )
    const savedReply =
      savedUser &&
      persisted.find((item) => item.role === 'assistant' && item.serverId! > savedUser.serverId!)
    const ids = new Set(persisted.map((item) => item.id))
    const asks = new Set(
      persisted.flatMap((item) => (item.clarification ? [item.clarification.toolCallId] : [])),
    )
    conversation.messages = conversation.messages.filter(
      (item) =>
        !ids.has(item.id) &&
        !(item.id === user.id && savedUser) &&
        !(item.id === reply.id && savedReply) &&
        !(item.clarification && asks.has(item.clarification.toolCallId)),
    )
    const server = [...conversation.messages.filter((item) => item.serverId), ...persisted].sort(
      (a, b) => a.serverId! - b.serverId!,
    )
    conversation.messages = [
      ...server,
      ...conversation.messages.filter(
        (item) => !item.serverId && (item.content || item.clarification),
      ),
    ]
    conversation.initialized = true
    if (!conversation.cursor) {
      conversation.cursor = page.nextCursor
      conversation.hasMore = page.hasMore
    }
    return !!savedReply
  }

  async function send(): Promise<boolean> {
    if (!canSend.value) return false
    const conversation = activeConversation.value
    const content = conversation.draft.trim()
    const pendingAsk = conversation.pendingAsk
    const captured = epoch
    const controller = new AbortController()
    streams.set(conversation.id, controller)
    conversation.streaming = true
    conversation.error = ''
    const oldIds = new Set(
      conversation.messages.flatMap((item) => (item.serverId ? [item.serverId] : [])),
    )
    const user: AssistantMessage = { id: crypto.randomUUID(), role: 'user', content }
    const reply: AssistantMessage = { id: crypto.randomUUID(), role: 'assistant', content: '' }
    let stopped = false
    let streamFailed = false
    try {
      if (!conversation.serverId) {
        const created = toAssistantConversation(
          await assistantApi.create(Array.from(content).slice(0, 8).join('')),
        )
        if (!valid(captured)) return false
        conversation.serverId = created.serverId
        conversation.title = created.title
      }
      if (!valid(captured) || controller.signal.aborted) return false
      conversation.messages.push(user, reply)
      conversation.draft = ''
      conversation.pendingAsk = null
      conversation.updatedAt = Date.now()
      const onEvent: Parameters<typeof assistantApi.send>[2] = (event) => {
        if (!valid(captured) || controller.signal.aborted) return
        if (event.event === 'delta') {
          const target = conversation.messages.find((item) => item.id === reply.id)
          if (target) target.content += event.data
        } else {
          const ask = toClarification(event.data)
          conversation.pendingAsk = ask
          conversation.messages.push({
            id: `ask-${ask.toolCallId}`,
            role: 'tool',
            content: ask.question,
            clarification: ask,
          })
        }
      }
      if (pendingAsk)
        await assistantApi.resume(
          {
            conversationId: conversation.serverId!,
            toolCallId: pendingAsk.toolCallId,
            answer: content,
          },
          controller.signal,
          onEvent,
        )
      else
        await assistantApi.send(
          { conversationId: conversation.serverId!, question: content },
          controller.signal,
          onEvent,
        )
    } catch (error) {
      stopped = controller.signal.aborted
      if (valid(captured) && !stopped) {
        streamFailed = true
        conversation.error = normalizeError(error).message
        if (!conversation.draft) conversation.draft = content
        if (conversation.serverId && error instanceof ApiError && error.code === 'SSE_TIMEOUT') {
          try {
            await assistantApi.interrupt(conversation.serverId)
          } catch {
            /* 保留超时提示。 */
          }
        }
        if (pendingAsk)
          conversation.error += ' 本轮恢复结果未确认，请刷新记录，勿重复提交相同回答。'
      }
    } finally {
      if (valid(captured) && !conversation.deleting) {
        try {
          if (conversation.messages.some((item) => item.id === user.id)) {
            const confirmed = await reconcile(conversation, user, reply, oldIds, captured)
            if (
              valid(captured) &&
              !confirmed &&
              !conversation.pendingAsk &&
              !stopped &&
              !streamFailed
            )
              conversation.error =
                '连接已结束，尚未确认最终回复。请刷新记录查看结果，避免重复发送。'
          }
        } catch (error) {
          if (valid(captured))
            conversation.error ||= `历史同步失败：${normalizeError(error).message}`
        }
      }
      if (valid(captured)) {
        conversation.streaming = false
        void loadConversations()
      }
      if (streams.get(conversation.id) === controller) streams.delete(conversation.id)
    }
    return !streamFailed && !stopped && valid(captured)
  }

  function cleanup(interrupt: boolean): void {
    epoch++
    for (const [id, controller] of streams) {
      if (interrupt) {
        const conversation = conversations.value.find((item) => item.id === id)
        if (conversation?.serverId)
          void assistantApi.interrupt(conversation.serverId).catch(() => {})
      }
      controller.abort()
    }
    for (const controller of historyRequests.values()) controller.abort()
    streams.clear()
    historyRequests.clear()
  }
  watch(
    () => [auth.user?.id, auth.token],
    () => {
      cleanup(false)
      const next = emptyAssistantConversation()
      conversations.value = [next]
      activeId.value = next.id
      listLoading.value = false
      listError.value = ''
      listPage.value = 0
      listHasMore.value = false
      if (open.value && auth.isAuthenticated) void loadConversations()
    },
    { flush: 'sync' },
  )
  watch(
    open,
    (visible) => {
      if (visible && auth.isAuthenticated) void loadConversations()
    },
    { immediate: true },
  )
  onScopeDispose(() => cleanup(true))
  return {
    conversations,
    sortedConversations,
    activeConversation,
    draft,
    canSend,
    listLoading,
    listError,
    listHasMore,
    loadConversations,
    loadMessages,
    newConversation,
    selectConversation,
    deleteConversation,
    send,
    stop,
  }
}
