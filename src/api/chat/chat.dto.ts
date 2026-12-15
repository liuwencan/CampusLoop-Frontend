export interface ChatItemDto {
  id: number
  title: string | null
  coverUrl: string | null
  price: number | null
  status: string
  available: boolean
}
export interface ChatNoticeExtraDto {
  title?: string | null
  level?: string | null
  bizType?: string | null
  bizId?: number | null
  reviewId?: number | null
  reason?: string | null
  status?: string | null
  item?: {
    id: number
    title?: string | null
    coverUrl?: string | null
    price?: number | null
  } | null
  orderNo?: string | null
  amount?: number | null
  paymentDeadlineAt?: string | null
  action?: { type: string; text: string; targetId?: number | null } | null
}
export interface ChatMessageDto {
  id: number
  conversationId: number
  senderId: number
  receiverId: number
  clientMessageId: string
  messageType: 'TEXT' | 'IMAGE' | 'ITEM' | 'NOTICE'
  noticeType?: string | null
  extra?: ChatNoticeExtraDto | null
  content: string | null
  itemId: number | null
  readAt: string | null
  createdAt: string
  item: ChatItemDto | null
}
export type NoticePreviewDto = Omit<ChatMessageDto, 'id' | 'messageType'> & {
  id?: null
  messageType: 'NOTICE'
}
export interface ChatConversationDto {
  id: number
  peer: { id: number; nickname: string | null; avatarUrl: string | null; role?: string | null }
  unreadCount: number
  lastMessage: ChatMessageDto | null
  lastMessageAt: string | null
  createdAt: string
}
export interface OpenConversationDto {
  conversation: ChatConversationDto
  item: ChatItemDto
}
export type SendChatMessageDto =
  | { clientMessageId: string; messageType: 'TEXT' | 'IMAGE'; content: string }
  | { clientMessageId: string; messageType: 'ITEM'; itemId: number }
export type MessageQueryDto = { size?: number } & (
  { beforeId?: number; afterId?: never } | { afterId?: number; beforeId?: never }
)
export interface MessageCursorDto {
  items: ChatMessageDto[]
  nextCursor: number | null
  hasMore: boolean
}
export interface ChatReadDto {
  conversationId: number
  readerId: number
  upToMessageId: number
  readAt: string
  updatedCount: number
}
export interface ChatTicketDto {
  ticket: string
  expiresInSeconds: number
  path: string
}
export type ChatServerEvent =
  | { type: 'READY' | 'PONG'; data: null; requestId?: string | null }
  | { type: 'MESSAGE'; data: ChatMessageDto }
  | { type: 'NOTICE_PREVIEW'; data: NoticePreviewDto }
  | { type: 'READ'; data: ChatReadDto }
  | { type: 'ERROR'; data: null; errorCode: string; message: string }
