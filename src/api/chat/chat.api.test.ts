import { afterEach, describe, expect, it } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { configureHttpAuth, httpClient } from '@/services/http/client'
import { chatApi } from './chat.api'

const mock = new MockAdapter(httpClient)
afterEach(() => mock.reset())

describe('Chat HTTP 接口契约', () => {
  it('使用当前登录凭据，打开会话只提交商品 ID', async () => {
    configureHttpAuth({ getToken: () => 'chat-token', onUnauthorized: () => undefined })
    mock.onPost('/business/chat/conversations').reply((config) => {
      expect(config.headers?.Authorization).toBe('Bearer chat-token')
      expect(JSON.parse(config.data)).toEqual({ itemId: 42 })
      return [200, { success: true, data: { conversation: { id: 5 }, item: { id: 42 } } }]
    })
    expect((await chatApi.open(42)).conversation.id).toBe(5)
  })
  it('保留会话分页元数据，游标查询严格区分前翻与补拉', async () => {
    mock.onGet('/business/chat/conversations').reply((config) => {
      expect(config.params).toEqual({ pageNo: 2, pageSize: 20 })
      return [
        200,
        { success: true, data: [], pageNo: 2, pageSize: 20, totalCount: 30, totalPage: 2 },
      ]
    })
    expect((await chatApi.conversations(2)).totalCount).toBe(30)
    const queries: unknown[] = []
    mock.onGet('/business/chat/conversations/5/messages').reply((config) => {
      queries.push(config.params)
      return [200, { success: true, data: { items: [], nextCursor: null, hasMore: false } }]
    })
    await chatApi.messages(5)
    await chatApi.messages(5, { beforeId: 100, size: 20 })
    await chatApi.messages(5, { afterId: 100, size: 100 })
    expect(queries).toEqual([
      { size: 20 },
      { beforeId: 100, size: 20 },
      { afterId: 100, size: 100 },
    ])
  })
  it('三种消息只发送对应载荷，已读提交消息边界，票据不传长期令牌到 URL', async () => {
    const payloads = [
      { clientMessageId: 'a', messageType: 'TEXT' as const, content: '你好' },
      {
        clientMessageId: 'b',
        messageType: 'IMAGE' as const,
        content: 'https://example.com/image.jpg',
      },
      { clientMessageId: 'c', messageType: 'ITEM' as const, itemId: 42 },
    ]
    const received: unknown[] = []
    mock.onPost('/business/chat/conversations/5/messages').reply((config) => {
      received.push(JSON.parse(config.data))
      return [200, { success: true, data: { id: 100 } }]
    })
    for (const payload of payloads) await chatApi.send(5, payload)
    expect(received).toEqual(payloads)
    mock.onPut('/business/chat/conversations/5/read').reply((config) => {
      expect(JSON.parse(config.data)).toEqual({ upToMessageId: 100 })
      return [200, { success: true, data: { updatedCount: 2 } }]
    })
    expect((await chatApi.read(5, 100)).updatedCount).toBe(2)
    mock.onGet('/business/chat/conversations/5').reply(200, { success: true, data: { id: 5 } })
    expect((await chatApi.conversation(5)).id).toBe(5)
    mock
      .onGet('/business/chat/unread-count')
      .reply(200, { success: true, data: { unreadCount: 3 } })
    expect((await chatApi.unread()).unreadCount).toBe(3)
    mock.onPost('/business/chat/ws-ticket').reply(200, {
      success: true,
      data: { ticket: 'one-time', path: '/ws/chat', expiresInSeconds: 30 },
    })
    expect((await chatApi.ticket()).ticket).toBe('one-time')
  })
  it('参与者权限错误由统一错误模型透传', async () => {
    mock.onGet('/business/chat/conversations/7').reply(404, {
      success: false,
      errorCode: 'CHAT_CONVERSATION_NOT_FOUND',
      message: '会话不存在',
    })
    await expect(chatApi.conversation(7)).rejects.toMatchObject({
      code: 'CHAT_CONVERSATION_NOT_FOUND',
      message: '会话不存在',
    })
  })
})
