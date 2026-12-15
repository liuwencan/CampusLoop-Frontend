import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { chatApi } from '@/api/chat/chat.api'
import { chatSocketUrl, connectChatSocket } from './chat-socket'

vi.mock('@/api/chat/chat.api', () => ({ chatApi: { ticket: vi.fn() } }))
class FakeSocket {
  static OPEN = 1
  static instances: FakeSocket[] = []
  readyState = 1
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  send = vi.fn()
  constructor(public url: string) {
    FakeSocket.instances.push(this)
  }
  close(): void {
    this.readyState = 3
    this.onclose?.()
  }
  emit(type: string): void {
    this.onmessage?.({ data: JSON.stringify({ type, data: null }) })
  }
}
let stop: (() => void) | undefined
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeSocket)
  FakeSocket.instances = []
  vi.mocked(chatApi.ticket).mockResolvedValue({
    ticket: 'ticket-1',
    path: '/ws/chat',
    expiresInSeconds: 30,
  })
})
afterEach(() => {
  stop?.()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('聊天实时连接', () => {
  it('透传无正式 ID 的通知预览帧', async () => {
    const onEvent = vi.fn()
    stop = connectChatSocket({ onEvent, onReady: vi.fn(), onState: vi.fn(), onError: vi.fn() })
    await flushPromises()
    const frame = {
      type: 'NOTICE_PREVIEW',
      data: { messageType: 'NOTICE', id: null, content: '提醒' },
    }
    FakeSocket.instances[0].onmessage?.({ data: JSON.stringify(frame) })
    expect(onEvent).toHaveBeenCalledWith(frame)
  })
  it('URL 只携带一次性票据，HTTPS 使用 WSS', () => {
    expect(chatSocketUrl('/ws/chat', 'one+time', 'https://campus.example')).toBe(
      'wss://campus.example/ws/chat?ticket=one%2Btime',
    )
  })
  it('READY 后发送 30 秒心跳，断线重新申请票据并重新同步，停止后不再重连', async () => {
    const ready = vi.fn()
    stop = connectChatSocket({
      onReady: ready,
      onEvent: vi.fn(),
      onState: vi.fn(),
      onError: vi.fn(),
    })
    await flushPromises()
    const first = FakeSocket.instances[0]!
    first.emit('READY')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(JSON.parse(first.send.mock.calls[0]![0])).toMatchObject({ type: 'PING' })
    vi.mocked(chatApi.ticket).mockResolvedValue({
      ticket: 'ticket-2',
      path: '/ws/chat',
      expiresInSeconds: 30,
    })
    first.close()
    await vi.advanceTimersByTimeAsync(1000)
    const second = FakeSocket.instances[1]!
    expect(second.url).toContain('ticket=ticket-2')
    second.emit('READY')
    expect(ready).toHaveBeenCalledTimes(2)
    stop()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeSocket.instances).toHaveLength(2)
  })
  it('未收到 READY 的连接超时重连；未完成的票据请求在停止后不创建连接', async () => {
    stop = connectChatSocket({
      onReady: vi.fn(),
      onEvent: vi.fn(),
      onState: vi.fn(),
      onError: vi.fn(),
    })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(13_000)
    expect(FakeSocket.instances).toHaveLength(2)
    stop()
    let resolveTicket!: (value: Awaited<ReturnType<typeof chatApi.ticket>>) => void
    vi.mocked(chatApi.ticket).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveTicket = resolve
      }),
    )
    stop = connectChatSocket({
      onReady: vi.fn(),
      onEvent: vi.fn(),
      onState: vi.fn(),
      onError: vi.fn(),
    })
    stop()
    resolveTicket({ ticket: 'late', path: '/ws/chat', expiresInSeconds: 30 })
    await flushPromises()
    expect(FakeSocket.instances).toHaveLength(2)
  })
})
