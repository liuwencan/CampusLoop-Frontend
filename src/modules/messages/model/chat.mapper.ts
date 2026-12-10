import type { ChatConversationDto, ChatItemDto, ChatMessageDto } from '@/api/chat/chat.dto'
import type {
  ChatConversation,
  ChatMessage,
  ChatProduct,
} from '@/modules/messages/types/chat.types'
import { mainItemImageUrl } from '@/shared/utils/item-image'

export function chatTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}
export function toChatProduct(dto: ChatItemDto): ChatProduct {
  return {
    id: dto.id,
    title: dto.title || '商品已不可用',
    image: mainItemImageUrl(dto.coverUrl),
    price: dto.price === null ? null : Number(dto.price),
    available: dto.available,
    status: dto.status,
  }
}
export function toChatMessage(dto: ChatMessageDto, userId: number): ChatMessage {
  return {
    id: String(dto.id),
    serverId: dto.id,
    clientMessageId: dto.clientMessageId,
    sender: dto.senderId === userId ? 'self' : 'seller',
    receiverId: dto.receiverId,
    type: dto.messageType,
    text: dto.messageType === 'TEXT' ? dto.content || '' : '',
    image:
      dto.messageType === 'IMAGE' && /^https?:\/\//i.test(dto.content || '') ? dto.content! : '',
    time: chatTime(dto.createdAt),
    createdAt: dto.createdAt,
    readAt: dto.readAt,
    delivery: 'sent',
    ...(dto.item ? { product: toChatProduct(dto.item) } : {}),
  }
}
export function toChatConversation(dto: ChatConversationDto, userId: number): ChatConversation {
  const lastMessage = dto.lastMessage ? toChatMessage(dto.lastMessage, userId) : null
  return {
    id: String(dto.id),
    peerId: dto.peer.id,
    peerName: dto.peer.nickname || `同学 #${dto.peer.id}`,
    peerAvatar: mainItemImageUrl(dto.peer.avatarUrl),
    unread: dto.unreadCount,
    updatedAt: chatTime(dto.lastMessageAt || dto.createdAt),
    updatedTime: dto.lastMessageAt || dto.createdAt,
    product: lastMessage?.product || null,
    lastMessage,
    messages: [],
    initialized: false,
    hasMore: false,
    beforeId: null,
  }
}
export function messagePreview(message: ChatMessage | null): string {
  if (!message) return '还没有消息，打个招呼吧'
  return message.type === 'IMAGE' ? '[图片]' : message.type === 'ITEM' ? '[商品卡片]' : message.text
}
