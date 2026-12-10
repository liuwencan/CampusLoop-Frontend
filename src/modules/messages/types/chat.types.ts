export interface ChatProduct {
  id: number
  title: string
  price: number | null
  image: string
  available: boolean
  status: string
}

export interface ChatMessage {
  id: string
  serverId: number | null
  clientMessageId: string
  sender: 'self' | 'seller'
  receiverId: number
  type: 'TEXT' | 'IMAGE' | 'ITEM'
  text: string
  image: string
  time: string
  createdAt: string
  readAt: string | null
  delivery: 'sending' | 'sent' | 'failed'
  failure?: string
  product?: ChatProduct
}

export interface ChatConversation {
  id: string
  peerId: number
  peerName: string
  peerAvatar: string
  updatedAt: string
  updatedTime: string
  unread: number
  product: ChatProduct | null
  lastMessage: ChatMessage | null
  messages: ChatMessage[]
  initialized: boolean
  hasMore: boolean
  beforeId: number | null
}

export type ChatConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
