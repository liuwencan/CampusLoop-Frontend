import { request, requestPage } from '@/services/http/client'
import { requestStream } from '@/services/http/stream'
import { ApiError } from '@/services/http/error'
import type { AiAskDto, AiConversationDto, AiMessagePageDto, AiStreamEvent } from './assistant.dto'

const AI_PATH = '/ai'
const CONVERSATIONS_PATH = `${AI_PATH}/conversations`

export function parseAiAsk(value: unknown): AiAskDto | null {
  if (
    !value ||
    typeof value !== 'object' ||
    !('toolCallId' in value) ||
    typeof value.toolCallId !== 'string' ||
    !value.toolCallId ||
    !('input' in value)
  )
    return null
  const input = value.input
  if (
    !input ||
    typeof input !== 'object' ||
    !('question' in input) ||
    typeof input.question !== 'string' ||
    !input.question.trim()
  )
    return null
  return {
    toolCallId: value.toolCallId,
    input: {
      question: input.question,
      options:
        'options' in input && Array.isArray(input.options)
          ? input.options.filter(
              (option): option is string => typeof option === 'string' && !!option.trim(),
            )
          : [],
    },
  }
}

function validateId(id: number): void {
  if (!Number.isSafeInteger(id) || id <= 0)
    throw new ApiError('会话编号无效，请刷新会话。', 'INVALID_ARGUMENT')
}

async function stream(
  path: string,
  body: { conversationId: number },
  signal: AbortSignal,
  onEvent: (event: AiStreamEvent) => void,
): Promise<void> {
  validateId(body.conversationId)
  await requestStream(`${AI_PATH}/chat${path}`, body, signal, ({ event, data }) => {
    if (event === 'delta') onEvent({ event, data })
    if (event === 'ask') {
      let value: unknown
      try {
        value = JSON.parse(data)
      } catch {
        value = null
      }
      const ask = parseAiAsk(value)
      if (!ask) throw new ApiError('助手返回的问题格式有误，请刷新会话后重试。', 'INVALID_RESPONSE')
      onEvent({ event, data: ask })
    }
  })
}

export const assistantApi = {
  create: (title?: string) =>
    request<AiConversationDto>({ method: 'POST', url: CONVERSATIONS_PATH, data: { title } }),
  conversations: (pageNo = 1, pageSize = 20) =>
    requestPage<AiConversationDto>({
      method: 'GET',
      url: CONVERSATIONS_PATH,
      params: { pageNo, pageSize },
    }),
  messages: (id: number, beforeId?: number, signal?: AbortSignal) => {
    validateId(id)
    return request<AiMessagePageDto>({
      method: 'GET',
      url: `${CONVERSATIONS_PATH}/${id}/messages`,
      params: { size: 30, ...(beforeId ? { beforeId } : {}) },
      signal,
    })
  },
  delete: (id: number) => {
    validateId(id)
    return request<null>({ method: 'DELETE', url: `${CONVERSATIONS_PATH}/${id}` })
  },
  interrupt: (id: number) => {
    validateId(id)
    return request<null>({
      method: 'POST',
      url: `${AI_PATH}/chat/interrupt`,
      data: { conversationId: id },
    })
  },
  send: (
    body: { conversationId: number; question: string },
    signal: AbortSignal,
    onEvent: (event: AiStreamEvent) => void,
  ) => stream('', body, signal, onEvent),
  resume: (
    body: { conversationId: number; toolCallId: string; answer: string },
    signal: AbortSignal,
    onEvent: (event: AiStreamEvent) => void,
  ) => stream('/resume', body, signal, onEvent),
}
