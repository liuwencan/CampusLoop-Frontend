import { request, requestPage } from '@/services/http/client'
import { itemApi } from '@/api/item/item.api'
import type {
  ChatConversationDto,
  ChatMessageDto,
  ChatReadDto,
  ChatTicketDto,
  MessageCursorDto,
  MessageQueryDto,
  OpenConversationDto,
  SendChatMessageDto,
} from './chat.dto'

const CHAT_PATH = '/business/chat'
const CONVERSATIONS_PATH = `${CHAT_PATH}/conversations`
export const chatApi = {
  // chat 接口只保存图片 URL，二进制复用现有图片上传接口。
  uploadImage: (file: File, signal: AbortSignal, onProgress: (percent: number) => void) =>
    itemApi.uploadImage(file, signal, onProgress),
  open: (itemId: number) =>
    request<OpenConversationDto>({ method: 'POST', url: CONVERSATIONS_PATH, data: { itemId } }),
  conversations: (pageNo = 1, pageSize = 20) =>
    requestPage<ChatConversationDto>({
      method: 'GET',
      url: CONVERSATIONS_PATH,
      params: { pageNo, pageSize },
    }),
  conversation: (id: number) =>
    request<ChatConversationDto>({ method: 'GET', url: `${CONVERSATIONS_PATH}/${id}` }),
  messages: (id: number, params: MessageQueryDto = { size: 20 }) =>
    request<MessageCursorDto>({
      method: 'GET',
      url: `${CONVERSATIONS_PATH}/${id}/messages`,
      params,
    }),
  send: (id: number, data: SendChatMessageDto) =>
    request<ChatMessageDto>({ method: 'POST', url: `${CONVERSATIONS_PATH}/${id}/messages`, data }),
  read: (id: number, upToMessageId: number) =>
    request<ChatReadDto>({
      method: 'PUT',
      url: `${CONVERSATIONS_PATH}/${id}/read`,
      data: { upToMessageId },
    }),
  unread: () =>
    request<{ unreadCount: number }>({ method: 'GET', url: `${CHAT_PATH}/unread-count` }),
  ticket: () => request<ChatTicketDto>({ method: 'POST', url: `${CHAT_PATH}/ws-ticket` }),
}
