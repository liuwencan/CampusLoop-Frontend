import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { assistantApi, parseAiAsk } from './assistant.api'
import { configureHttpAuth, httpClient } from '@/services/http/client'

const mock = new MockAdapter(httpClient)
beforeEach(() => configureHttpAuth({ getToken: () => 'session', onUnauthorized: vi.fn() }))
afterEach(() => {
  mock.reset()
  vi.unstubAllGlobals()
})

describe('AI 接口契约', () => {
  it('创建、分页列表、历史游标、停止和删除使用真实 ID', async () => {
    mock.onPost('/ai/conversations').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({ title: '买教材' })
      expect(config.headers?.Authorization).toBe('Bearer session')
      return [200, { success: true, data: { id: 357, title: '买教材' } }]
    })
    expect((await assistantApi.create('买教材')).id).toBe(357)
    mock.onGet('/ai/conversations').reply((config) => {
      expect(config.params).toEqual({ pageNo: 2, pageSize: 20 })
      return [
        200,
        { success: true, data: [], pageNo: 2, pageSize: 20, totalCount: 21, totalPage: 2 },
      ]
    })
    expect((await assistantApi.conversations(2)).totalPage).toBe(2)
    mock.onGet('/ai/conversations/357/messages').reply((config) => {
      expect(config.params).toEqual({ size: 30, beforeId: 973 })
      return [200, { success: true, data: { items: [], nextCursor: null, hasMore: false } }]
    })
    expect((await assistantApi.messages(357, 973)).items).toEqual([])
    mock.onPost('/ai/chat/interrupt').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual({ conversationId: 357 })
      return [200, { success: true, data: null }]
    })
    await assistantApi.interrupt(357)
    mock.onDelete('/ai/conversations/357').reply(200, { success: true, data: null })
    await assistantApi.delete(357)
  })

  it('发送及恢复读取 delta 原文和 ask，未知事件不充当正文', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(
        async () =>
          new Response(
            'event:heartbeat\ndata:{}\n\nevent:delta\ndata:  文本 \n\nevent:ask\ndata:{"toolCallId":"call-1","input":{"question":"预算？","options":["500元",42]}}\n\n',
            { headers: { 'Content-Type': 'text/event-stream' } },
          ),
      )
    vi.stubGlobal('fetch', fetchMock)
    const callback = vi.fn()
    await assistantApi.send(
      { conversationId: 357, question: '推荐电脑' },
      new AbortController().signal,
      callback,
    )
    expect(callback.mock.calls).toEqual([
      [{ event: 'delta', data: ' 文本 ' }],
      [
        {
          event: 'ask',
          data: { toolCallId: 'call-1', input: { question: '预算？', options: ['500元'] } },
        },
      ],
    ])
    await assistantApi.resume(
      { conversationId: 357, toolCallId: 'call-1', answer: '500元' },
      new AbortController().signal,
      vi.fn(),
    )
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/ai/chat/resume')
    expect(JSON.parse(fetchMock.mock.calls[1]?.[1].body as string)).toEqual({
      conversationId: 357,
      toolCallId: 'call-1',
      answer: '500元',
    })
    expect(parseAiAsk({ toolCallId: 'x', input: { options: [] } })).toBeNull()
    await expect(
      assistantApi.send(
        { conversationId: Number.MAX_SAFE_INTEGER + 1, question: '问题' },
        new AbortController().signal,
        vi.fn(),
      ),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' })
  })
})
