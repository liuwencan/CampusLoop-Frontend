import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureHttpAuth } from './client'
import { createSseParser, requestStream, SSE_TIMEOUT_MS } from './stream'

const unauthorized = vi.fn()
let token: string | null
beforeEach(() => {
  token = 'session-a'
  configureHttpAuth({ getToken: () => token, onUnauthorized: unauthorized })
  vi.clearAllMocks()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('POST SSE 传输', () => {
  it('跨块 CRLF、多行 data、注释、空格及不完整尾帧', () => {
    const events: { event: string; data: string }[] = []
    const parse = createSseParser((event) => events.push(event))
    const text =
      ': heartbeat\r\nevent:delta\r\ndata:  带空格 \r\ndata:下一行\r\n\r\nevent:ask\ndata:{"a":1}\n\nevent:delta\ndata:半条'
    for (const character of text) parse(character)
    parse('', true)
    expect(events).toEqual([
      { event: 'delta', data: ' 带空格 \n下一行' },
      { event: 'ask', data: '{"a":1}' },
    ])
  })

  it('UTF-8 多字节被拆开时仍完整解码，使用统一 baseURL 和认证头', async () => {
    const data = new TextEncoder().encode('event:delta\ndata:你好\n\n')
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            for (const byte of data) controller.enqueue(Uint8Array.of(byte))
            controller.close()
          },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } },
      ),
    )
    vi.stubGlobal('fetch', fetchMock)
    const callback = vi.fn()
    await requestStream(
      '/ai/chat',
      { conversationId: 357, question: '你好' },
      new AbortController().signal,
      callback,
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ai/chat',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer session-a',
          Accept: 'text/event-stream',
        }),
      }),
    )
    expect(callback).toHaveBeenCalledWith({ event: 'delta', data: '你好' })
  })

  it('兼容 HTTP 和业务 JSON 错误，旧 token 的 401 不清除新会话', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ errorCode: 'AUTH_NOT_LOGIN', message: '请登录' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    )
    await expect(
      requestStream('/ai/chat', {}, new AbortController().signal, vi.fn()),
    ).rejects.toMatchObject({ code: 'AUTH_NOT_LOGIN', status: 401 })
    expect(unauthorized).toHaveBeenCalledTimes(1)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => {
        token = 'session-b'
        return new Response(JSON.stringify({ errorCode: 'AUTH_NOT_LOGIN' }), { status: 401 })
      }),
    )
    await expect(
      requestStream('/ai/chat', {}, new AbortController().signal, vi.fn()),
    ).rejects.toMatchObject({ status: 401 })
    expect(unauthorized).toHaveBeenCalledTimes(1)
  })

  it('绝对超时为30分钟，未到期不关闭，到期中止且不重试', async () => {
    vi.useFakeTimers()
    let aborted = false
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            aborted = true
            reject(new DOMException('Aborted', 'AbortError'))
          })
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const sending = requestStream('/ai/chat', {}, new AbortController().signal, vi.fn())
    const check = expect(sending).rejects.toMatchObject({ code: 'SSE_TIMEOUT' })
    expect(SSE_TIMEOUT_MS).toBe(1_800_000)
    await vi.advanceTimersByTimeAsync(SSE_TIMEOUT_MS - 1)
    expect(aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await check
    expect(aborted).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
