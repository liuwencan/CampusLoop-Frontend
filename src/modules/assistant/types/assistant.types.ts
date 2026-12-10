export interface AssistantMessage {
  id: string
  serverId?: number
  role: 'user' | 'assistant' | 'tool'
  content: string
  clarification?: AssistantClarification
}

export interface AssistantClarification {
  toolCallId: string
  question: string
  options: string[]
}

export interface AssistantConversation {
  id: string
  serverId: number | null
  title: string
  updatedAt: number
  draft: string
  messages: AssistantMessage[]
  initialized: boolean
  loading: boolean
  streaming: boolean
  stopping: boolean
  deleting: boolean
  error: string
  hasMore: boolean
  cursor: number | null
  pendingAsk: AssistantClarification | null
}
