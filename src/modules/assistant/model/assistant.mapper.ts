import { parseAiAsk } from '@/api/assistant/assistant.api'
import type { AiAskDto, AiConversationDto, AiMessageDto } from '@/api/assistant/assistant.dto'
import type {
  AssistantClarification,
  AssistantConversation,
  AssistantMessage,
} from '@/modules/assistant/types/assistant.types'
import { ApiError } from '@/services/http/error'

export function toClarification(ask: AiAskDto): AssistantClarification {
  return {
    toolCallId: ask.toolCallId,
    question: ask.input.question,
    options: ask.input.options ?? [],
  }
}

export function toAssistantMessage(row: AiMessageDto): AssistantMessage {
  let clarification: AssistantClarification | undefined
  if (row.role === 'TOOL') {
    try {
      const ask = parseAiAsk(JSON.parse(row.content))
      if (ask) clarification = toClarification(ask)
    } catch {
      /* 未识别的工具消息按纯文本展示。 */
    }
  }
  return {
    id: `server-${row.id}`,
    serverId: row.id,
    role: row.role === 'USER' ? 'user' : row.role === 'TOOL' ? 'tool' : 'assistant',
    content: clarification?.question ?? row.content,
    clarification,
  }
}

export function emptyAssistantConversation(): AssistantConversation {
  return {
    id: crypto.randomUUID(),
    serverId: null,
    title: '新会话',
    updatedAt: Date.now(),
    draft: '',
    messages: [],
    initialized: true,
    loading: false,
    streaming: false,
    stopping: false,
    deleting: false,
    error: '',
    hasMore: false,
    cursor: null,
    pendingAsk: null,
  }
}

export function toAssistantConversation(row: AiConversationDto): AssistantConversation {
  if (!Number.isSafeInteger(row.id) || row.id <= 0)
    throw new ApiError('会话编号超出支持范围。', 'INVALID_RESPONSE')
  const time = new Date(row.updateTime).getTime()
  return {
    ...emptyAssistantConversation(),
    id: `server-${row.id}`,
    serverId: row.id,
    title: row.title,
    updatedAt: Number.isFinite(time) ? time : Date.now(),
    initialized: false,
  }
}
