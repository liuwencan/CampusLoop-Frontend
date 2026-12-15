import { chatApi } from '@/api/chat/chat.api'
import type { ChatServerEvent } from '@/api/chat/chat.dto'
import { ApiError, normalizeError } from '@/services/http/error'
import type { ChatConnectionState } from '@/modules/messages/types/chat.types'

export function chatSocketUrl(
  path: string,
  ticket: string,
  origin = window.location.origin,
): string {
  const base = import.meta.env.VITE_CHAT_WS_BASE_URL || import.meta.env.VITE_API_BASE_URL || origin
  const url = new URL(path, new URL(base, origin))
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol))
    throw new Error('聊天连接地址无效')
  url.protocol = url.protocol === 'https:' || url.protocol === 'wss:' ? 'wss:' : 'ws:'
  url.searchParams.set('ticket', ticket)
  return url.toString()
}

interface ChatSocketOptions {
  onEvent: (event: ChatServerEvent) => void
  onReady: () => void
  onState: (state: ChatConnectionState) => void
  onError: (error: ApiError) => void
}

/** 长期令牌只用于 HTTP 申请票据；每次重连申请新的一次性票据。 */
export function connectChatSocket(options: ChatSocketOptions): () => void {
  let stopped = false
  let socket: WebSocket | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let heartbeat: ReturnType<typeof setInterval> | undefined
  let readyTimer: ReturnType<typeof setTimeout> | undefined
  let retries = 0
  let lastResponse = 0

  function clearConnectionTimers(): void {
    clearInterval(heartbeat)
    clearTimeout(readyTimer)
  }
  function schedule(): void {
    if (stopped || retryTimer) return
    options.onState('reconnecting')
    retryTimer = setTimeout(
      () => {
        retryTimer = undefined
        void connect()
      },
      Math.min(30_000, 1000 * 2 ** Math.min(retries++, 5)),
    )
  }
  async function connect(): Promise<void> {
    if (stopped) return
    options.onState(retries ? 'reconnecting' : 'connecting')
    try {
      const ticket = await chatApi.ticket()
      if (stopped) return
      const current = new WebSocket(chatSocketUrl(ticket.path, ticket.ticket))
      socket = current
      readyTimer = setTimeout(() => current.close(), 12_000)
      current.onmessage = ({ data }: MessageEvent<unknown>) => {
        if (stopped || socket !== current || typeof data !== 'string') return
        let event: ChatServerEvent
        try {
          event = JSON.parse(data) as ChatServerEvent
        } catch {
          return
        }
        if (!event || typeof event.type !== 'string') return
        lastResponse = Date.now()
        if (event.type === 'READY') {
          clearConnectionTimers()
          retries = 0
          options.onState('connected')
          heartbeat = setInterval(() => {
            if (Date.now() - lastResponse > 65_000) {
              current.close()
              return
            }
            if (current.readyState === WebSocket.OPEN)
              current.send(JSON.stringify({ type: 'PING', requestId: crypto.randomUUID() }))
          }, 30_000)
          options.onReady()
        } else if (event.type === 'ERROR') {
          options.onError(
            new ApiError(
              event.message || '聊天连接异常，请稍后重试。',
              event.errorCode || 'CHAT_SOCKET_ERROR',
            ),
          )
        } else if (
          event.type === 'MESSAGE' ||
          event.type === 'READ' ||
          event.type === 'NOTICE_PREVIEW'
        )
          options.onEvent(event)
      }
      current.onerror = () => current.close()
      current.onclose = () => {
        if (socket !== current) return
        clearConnectionTimers()
        socket = null
        schedule()
      }
    } catch (error) {
      if (stopped) return
      options.onError(normalizeError(error))
      schedule()
    }
  }
  void connect()
  return () => {
    stopped = true
    clearTimeout(retryTimer)
    clearConnectionTimers()
    socket?.close()
    socket = null
    options.onState('disconnected')
  }
}
