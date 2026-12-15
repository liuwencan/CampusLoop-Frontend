export interface ChatProduct {
  id: number
  title: string
  price: number | null
  image: string
  available: boolean
  status: string
}

export type NoticeAction = { text: string } & (
  | { type: 'VIEW_MY_ITEM' | 'EDIT_ITEM' | 'VIEW_ORDER' | 'VIEW_REPORT'; targetId: number }
  | { type: 'VIEW_CAMPUS_AUTH' | 'VIEW_REAL_AUTH' }
)

export interface ChatNotice {
  title: string
  level: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR'
  reason?: string
  item?: { title: string; image: string; price?: string }
  orderNo?: string
  amount?: string
  refund?: boolean
  deadline?: number
  reportResult?: string
  action?: NoticeAction
}

export interface ChatMessage {
  id: string
  serverId: number | null
  clientMessageId: string
  sender: 'self' | 'seller'
  receiverId: number
  type: 'TEXT' | 'IMAGE' | 'ITEM' | 'NOTICE'
  notice?: ChatNotice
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
  isSystem: boolean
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
