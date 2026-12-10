import { getHttpToken, handleStreamUnauthorized, httpClient } from './client'
import { ApiError } from './error'

export const SSE_TIMEOUT_MS = 30 * 60 * 1000

export interface SseEvent {
  event: string
  data: string
}

/** 分块安全的 SSE 解码器；仅移除 data: 后一个可选空格，保留正文空白。 */
export function createSseParser(onEvent: (event: SseEvent) => void) {
  let buffer = ''
  let event = 'message'
  let data: string[] = []
  return (chunk: string, end = false): void => {
    buffer += chunk
    let match: RegExpExecArray | null
    while ((match = /\r\n|\r|\n/.exec(buffer))) {
      if (!end && match[0] === '\r' && match.index === buffer.length - 1) break
      const line = buffer.slice(0, match.index)
      buffer = buffer.slice(match.index + match[0].length)
      if (!line) {
        if (data.length) onEvent({ event, data: data.join('\n') })
        event = 'message'
        data = []
      } else if (!line.startsWith(':')) {
        const colon = line.indexOf(':')
        const field = colon < 0 ? line : line.slice(0, colon)
        const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '')
        if (field === 'event') event = value
        if (field === 'data') data.push(value)
      }
    }
    // EOF 未被空行终止的半条事件不提交。
  }
}

export async function requestStream(
  url: string,
  body: object,
  signal: AbortSignal,
  onEvent: (event: SseEvent) => void,
): Promise<void> {
  const token = getHttpToken()
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort, { once: true })
  if (signal.aborted) abort()
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, SSE_TIMEOUT_MS)
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    const response = await fetch(httpClient.getUri({ url }), {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      credentials: httpClient.defaults.withCredentials ? 'include' : 'same-origin',
    })
    if (!response.ok || !response.headers.get('content-type')?.includes('text/event-stream')) {
      let detail: unknown
      try {
        detail = await response.json()
      } catch {
        detail = null
      }
      const payload = typeof detail === 'object' && detail !== null ? detail : {}
      const code =
        'errorCode' in payload && typeof payload.errorCode === 'string'
          ? payload.errorCode
          : 'HTTP_ERROR'
      if (response.status === 401 || code === 'AUTH_NOT_LOGIN') handleStreamUnauthorized(token)
      throw new ApiError(
        'message' in payload && typeof payload.message === 'string'
          ? payload.message
          : '助手连接失败，请稍后重试。',
        code,
        response.status,
      )
    }
    if (!response.body) throw new ApiError('浏览器不支持流式响应。', 'INVALID_RESPONSE')
    reader = response.body.getReader()
    const decoder = new TextDecoder()
    const parse = createSseParser(onEvent)
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      parse(decoder.decode(value, { stream: true }))
    }
    parse(decoder.decode(), true)
  } catch (error) {
    try {
      await reader?.cancel()
    } catch {
      /* 流可能已关闭。 */
    }
    if (timedOut)
      throw new ApiError('回复已超过 30 分钟，连接已结束。请刷新会话查看结果。', 'SSE_TIMEOUT')
    if (signal.aborted || error instanceof ApiError) throw error
    throw new ApiError('助手连接中断，请刷新会话查看已保存的消息。', 'NETWORK_ERROR')
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
    reader?.releaseLock()
  }
}
