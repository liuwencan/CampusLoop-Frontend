export interface AiConversationDto {
  id: number
  userId: number
  title: string
  messageCount: number
  createTime: string
  updateTime: string
}

export interface AiMessageDto {
  id: number
  conversationId: number
  userId: number
  role: 'USER' | 'ASSISTANT' | 'TOOL'
  content: string
  createTime: string
}

export interface AiMessagePageDto {
  items: AiMessageDto[]
  nextCursor: number | null
  hasMore: boolean
}

export interface AiAskDto {
  toolCallId: string
  input: { question: string; options?: string[] }
}

export type AiStreamEvent = { event: 'delta'; data: string } | { event: 'ask'; data: AiAskDto }
