import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope, ref, type EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { useAuthStore } from '@/modules/auth'
import { assistantApi } from '@/api/assistant/assistant.api'
import type { AiConversationDto, AiMessageDto, AiStreamEvent } from '@/api/assistant/assistant.dto'
import { ApiError } from '@/services/http/error'
import { useAssistantConversations } from './useAssistantConversations'

vi.mock('@/api/assistant/assistant.api', async (original) => ({
  ...(await original<typeof import('@/api/assistant/assistant.api')>()),
  assistantApi: {
    create: vi.fn(),
    conversations: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
    resume: vi.fn(),
    interrupt: vi.fn(),
    delete: vi.fn(),
  },
}))

export const row = (id = 357): AiConversationDto => ({
  id,
  userId: 1,
  title: '校园闲置',
  messageCount: 0,
  createTime: '2026-12-10T20:00:00',
  updateTime: '2026-12-10T20:00:00',
})
const message = (id: number, role: AiMessageDto['role'], content: string): AiMessageDto => ({
  id,
  role,
  content,
  conversationId: 357,
  userId: 1,
  createTime: '2026-12-10T20:00:00',
})
const page = (items: AiMessageDto[], hasMore = false) => ({
  items,
  hasMore,
  nextCursor: items[0]?.id ?? null,
})
let scope: EffectScope
let chat: ReturnType<typeof useAssistantConversations>
let auth: ReturnType<typeof useAuthStore>
let onEvent: (event: AiStreamEvent) => void
let finish: () => void

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  auth = useAuthStore()
  auth.token = 'session'
  auth.user = {
    id: 1,
    username: null,
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  vi.mocked(assistantApi.create).mockResolvedValue(row())
  vi.mocked(assistantApi.conversations).mockResolvedValue({
    success: true,
    message: null,
    errorCode: null,
    data: [row()],
    pageNo: 1,
    totalCount: 1,
    pageSize: 20,
    totalPage: 1,
  })
  vi.mocked(assistantApi.messages).mockResolvedValue(page([]))
  vi.mocked(assistantApi.interrupt).mockResolvedValue(null)
  vi.mocked(assistantApi.delete).mockResolvedValue(null)
  vi.mocked(assistantApi.send).mockImplementation((_body, signal, callback) => {
    onEvent = callback
    return new Promise<void>((resolve, reject) => {
      finish = resolve
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
        once: true,
      })
    })
  })
  scope = effectScope()
  chat = scope.run(() => useAssistantConversations(ref(false)))!
})
afterEach(() => scope.stop())

describe('真实智能助手会话', () => {
  it('先创建真实会话再发流，保留增量空白，流结束后用落库全文校准且不重复消息', async () => {
    chat.draft.value = '买教材'
    const sending = chat.send()
    await flushPromises()
    expect(assistantApi.create).toHaveBeenCalledWith('买教材')
    expect(assistantApi.send).toHaveBeenCalledWith(
      { conversationId: 357, question: '买教材' },
      expect.any(AbortSignal),
      expect.any(Function),
    )
    onEvent({ event: 'delta', data: ' 检查\n' })
    onEvent({ event: 'delta', data: '版本 ' })
    expect(chat.activeConversation.value.messages.at(-1)?.content).toBe(' 检查\n版本 ')
    expect(await chat.send()).toBe(false)
    vi.mocked(assistantApi.messages).mockResolvedValue(
      page([message(1, 'USER', '买教材'), message(2, 'ASSISTANT', '检查教材版本与缺页。')]),
    )
    finish()
    await sending
    expect(chat.activeConversation.value.messages.map((item) => item.content)).toEqual([
      '买教材',
      '检查教材版本与缺页。',
    ])
    expect(chat.activeConversation.value.streaming).toBe(false)
    expect(chat.activeConversation.value.error).toBe('')
  })

  it('新建及切换时隔离草稿，原会话流持续写回原会话', async () => {
    chat.draft.value = '买教材'
    const sending = chat.send()
    await flushPromises()
    const first = chat.activeConversation.value
    chat.draft.value = '追问草稿'
    chat.newConversation()
    chat.draft.value = '第二个草稿'
    onEvent({ event: 'delta', data: '第一条回复' })
    expect(chat.activeConversation.value.messages).toEqual([])
    chat.selectConversation(first.id)
    expect(chat.draft.value).toBe('追问草稿')
    expect(first.messages.at(-1)?.content).toBe('第一条回复')
    finish()
    await sending
  })

  it('ask 保存 toolCallId，回答走 resume，再次澄清替换等待状态', async () => {
    const ask = { toolCallId: 'call-1', input: { question: '预算？', options: ['500元'] } }
    chat.draft.value = '推荐电脑'
    const sending = chat.send()
    await flushPromises()
    onEvent({ event: 'ask', data: ask })
    vi.mocked(assistantApi.messages).mockResolvedValue(
      page([message(1, 'USER', '推荐电脑'), message(2, 'TOOL', JSON.stringify(ask))]),
    )
    finish()
    await sending
    expect(chat.activeConversation.value.pendingAsk?.toolCallId).toBe('call-1')
    expect(
      chat.activeConversation.value.messages.filter((item) => item.clarification),
    ).toHaveLength(1)
    vi.mocked(assistantApi.resume).mockImplementation(async (_body, _signal, callback) => {
      callback({ event: 'ask', data: { toolCallId: 'call-2', input: { question: '用途？' } } })
    })
    chat.draft.value = '500元'
    await chat.send()
    expect(assistantApi.resume).toHaveBeenCalledWith(
      { conversationId: 357, toolCallId: 'call-1', answer: '500元' },
      expect.any(AbortSignal),
      expect.any(Function),
    )
    expect(chat.activeConversation.value.pendingAsk?.toolCallId).toBe('call-2')
  })

  it('历史 TOOL 卡片不自动恢复过期的澄清状态；历史分页按游标去重', async () => {
    await chat.loadConversations()
    vi.mocked(assistantApi.messages).mockResolvedValueOnce(
      page(
        [
          message(3, 'TOOL', JSON.stringify({ toolCallId: 'old', input: { question: '预算？' } })),
          message(4, 'USER', '500元'),
        ],
        true,
      ),
    )
    chat.selectConversation('server-357')
    await flushPromises()
    expect(chat.activeConversation.value.pendingAsk).toBeNull()
    vi.mocked(assistantApi.messages).mockResolvedValueOnce(
      page([message(1, 'USER', '买电脑'), message(3, 'TOOL', '{}')]),
    )
    await chat.loadMessages(chat.activeConversation.value, true)
    expect(assistantApi.messages).toHaveBeenLastCalledWith(357, 3, expect.any(AbortSignal))
    expect(chat.activeConversation.value.messages.map((item) => item.serverId)).toEqual([1, 3, 4])
  })

  it('创建失败保留草稿，不使用临时 ID 发起聊天', async () => {
    vi.mocked(assistantApi.create).mockRejectedValue(new ApiError('请更新后端', 'HTTP_ERROR', 404))
    chat.draft.value = '第一条问题'
    await chat.send()
    expect(chat.draft.value).toBe('第一条问题')
    expect(assistantApi.send).not.toHaveBeenCalled()
    expect(chat.activeConversation.value.error).toBe('请更新后端')
    expect(chat.activeConversation.value.streaming).toBe(false)
  })

  it('断流不当成成功，不重放 POST；保留输入与已收到的内容', async () => {
    vi.mocked(assistantApi.send).mockImplementationOnce(async (_body, _signal, callback) => {
      callback({ event: 'delta', data: '部分回复' })
      throw new ApiError('网络中断', 'NETWORK_ERROR')
    })
    chat.draft.value = '咨询'
    await chat.send()
    expect(assistantApi.send).toHaveBeenCalledTimes(1)
    expect(chat.draft.value).toBe('咨询')
    expect(chat.activeConversation.value.messages.at(-1)?.content).toBe('部分回复')
    expect(chat.activeConversation.value.error).toBe('网络中断')
  })

  it('空流结束提示尚未确认回复，超时请求服务端中断', async () => {
    vi.mocked(assistantApi.send).mockResolvedValueOnce()
    chat.draft.value = '咨询'
    await chat.send()
    expect(chat.activeConversation.value.error).toContain('尚未确认最终回复')
    vi.mocked(assistantApi.send).mockRejectedValueOnce(new ApiError('30 分钟超时', 'SSE_TIMEOUT'))
    chat.draft.value = '继续'
    await chat.send()
    expect(assistantApi.interrupt).toHaveBeenCalledWith(357)
  })

  it('停止失败保留流，删除生成中的会话必须先成功中断', async () => {
    chat.draft.value = '咨询'
    const sending = chat.send()
    await flushPromises()
    const id = chat.activeConversation.value.id
    vi.mocked(assistantApi.interrupt).mockRejectedValueOnce(new ApiError('停止失败', 'HTTP_ERROR'))
    await chat.deleteConversation(id)
    expect(assistantApi.delete).not.toHaveBeenCalled()
    expect(chat.activeConversation.value.streaming).toBe(true)
    await chat.deleteConversation(id)
    await sending
    expect(assistantApi.delete).toHaveBeenCalledWith(357)
    expect(chat.conversations.value.some((item) => item.id === id)).toBe(false)
  })

  it('删除请求失败仍恢复停止后的输入状态并保留会话', async () => {
    chat.draft.value = '咨询'
    const sending = chat.send()
    await flushPromises()
    const id = chat.activeConversation.value.id
    vi.mocked(assistantApi.delete).mockRejectedValueOnce(new ApiError('删除失败', 'HTTP_ERROR'))
    await chat.deleteConversation(id)
    await sending
    expect(chat.activeConversation.value.id).toBe(id)
    expect(chat.activeConversation.value.streaming).toBe(false)
    expect(chat.activeConversation.value.deleting).toBe(false)
    expect(chat.activeConversation.value.error).toBe('删除失败')
  })

  it('身份变更清除旧消息，忽略旧请求的迟到结果', async () => {
    chat.draft.value = '咨询'
    const sending = chat.send()
    await flushPromises()
    auth.clearSession()
    onEvent({ event: 'delta', data: '旧账号信息' })
    await sending
    expect(chat.activeConversation.value.messages).toEqual([])
    expect(chat.canSend.value).toBe(false)
    expect(chat.conversations.value).toHaveLength(1)
  })
})
