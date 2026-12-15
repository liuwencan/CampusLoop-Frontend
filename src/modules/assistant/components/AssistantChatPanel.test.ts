import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth'
import { assistantApi } from '@/api/assistant/assistant.api'
import AssistantChatPanel from './AssistantChatPanel.vue'

vi.mock('@/api/assistant/assistant.api', async (original) => ({
  ...(await original<typeof import('@/api/assistant/assistant.api')>()),
  assistantApi: {
    create: vi.fn(),
    conversations: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
    resume: vi.fn(),
    interrupt: vi.fn(),
    delete: vi.fn(),
  },
}))

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(assistantApi.create).mockResolvedValue({
    id: 357,
    userId: 1,
    title: '校园闲置',
    messageCount: 0,
    createTime: '2026-12-10T20:00:00',
    updateTime: '2026-12-10T20:00:00',
  })
  vi.mocked(assistantApi.conversations).mockResolvedValue({
    success: true,
    message: null,
    errorCode: null,
    data: [],
    pageNo: 1,
    pageSize: 20,
    totalCount: 0,
    totalPage: 0,
  })
  vi.mocked(assistantApi.messages).mockResolvedValue({
    items: [],
    hasMore: false,
    nextCursor: null,
  })
  vi.mocked(assistantApi.send).mockImplementation(async (_body, _signal, onEvent) => {
    onEvent({ event: 'delta', data: '请拍摄清晰的实物图片。' })
  })
})

function mountPanel() {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.token = 'session'
  auth.user = {
    id: 1,
    username: null,
    displayName: '同学',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div />' } }],
  })
  return mount(AssistantChatPanel, { props: { open: true }, global: { plugins: [pinia, router] } })
}

let wrapper: VueWrapper | undefined
afterEach(() => wrapper?.unmount())

describe('智能助手面板', () => {
  it('增量回复边接收边排版，历史同步后使用持久化内容，用户输入保持原文', async () => {
    let finish!: () => void
    let emit!: Parameters<typeof assistantApi.send>[2]
    vi.mocked(assistantApi.send).mockImplementationOnce((_body, _signal, onEvent) => {
      emit = onEvent
      return new Promise<void>((resolve) => {
        finish = resolve
      })
    })
    const question = '**发布**流程'
    const row = { conversationId: 357, userId: 1, createTime: '2026-12-10T20:00:00' }
    vi.mocked(assistantApi.messages).mockResolvedValueOnce({
      items: [
        { ...row, id: 1, role: 'USER', content: question },
        {
          ...row,
          id: 2,
          role: 'ASSISTANT',
          content: '## 发布指南\n\n1. **拍摄实物**\n2. 填写价格\n\n> 提交审核',
        },
      ],
      hasMore: false,
      nextCursor: null,
    })
    wrapper = mountPanel()
    await wrapper.get('textarea').setValue(question)
    await wrapper.get('[aria-label="发送给智能助手"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.user .message-bubble').text()).toBe(question)
    expect(wrapper.get('.assistant .message-bubble').text()).toBe('正在思考…')
    emit({ event: 'delta', data: '## 发布指南\n\n1. **拍摄' })
    await flushPromises()
    expect(wrapper.get('.assistant h2').text()).toBe('发布指南')
    expect(wrapper.get('.assistant li strong').text()).toBe('拍摄')
    emit({ event: 'delta', data: '实物**\n2. 填写价格' })
    await flushPromises()
    expect(wrapper.get('.assistant li strong').text()).toBe('拍摄实物')
    expect(wrapper.findAll('.assistant li')).toHaveLength(2)
    finish()
    await flushPromises()
    expect(wrapper.get('.assistant blockquote').text()).toBe('提交审核')
    expect(wrapper.findAll('.assistant-markdown')).toHaveLength(1)
  })

  it('快捷问题只填入草稿，发送后可新建并通过历史列表切回', async () => {
    wrapper = mountPanel()
    expect(wrapper.get('.welcome').text()).toBe('你好，有什么可以帮你？')
    await wrapper.get('.quick-questions button').trigger('click')
    expect(wrapper.get('textarea').element.value).toBe('怎么发布我的第一件闲置？')
    expect(wrapper.find('.message-list').exists()).toBe(false)
    await wrapper.get('[aria-label="发送给智能助手"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.welcome').exists()).toBe(false)
    expect(wrapper.get('.user .message-bubble').text()).toBe('怎么发布我的第一件闲置？')
    await wrapper.get('.new-session').trigger('click')
    expect(wrapper.find('.welcome').exists()).toBe(true)
    await wrapper.get('[aria-controls="assistant-conversation-history"]').trigger('click')
    expect(wrapper.findAll('.session-select')).toHaveLength(2)
    await wrapper.get('[aria-label="搜索会话"]').setValue('校园闲置')
    expect(wrapper.findAll('.session-select')).toHaveLength(1)
    await wrapper.get('.session-select').trigger('click')
    expect(wrapper.get('.user .message-bubble').text()).toBe('怎么发布我的第一件闲置？')
  })

  it('中文输入法和 Shift + Enter 不误发消息，Enter 发送', async () => {
    wrapper = mountPanel()
    const input = wrapper.get('textarea')
    await input.setValue('咨询校园交易')
    await input.trigger('keydown', { key: 'Enter', isComposing: true })
    await input.trigger('keydown', { key: 'Enter', keyCode: 229 })
    await input.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(wrapper.find('.message-list').exists()).toBe(false)
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(wrapper.get('.user .message-bubble').text()).toBe('咨询校园交易')
    expect(wrapper.get('[aria-label="发送给智能助手"]').attributes('disabled')).toBeDefined()
  })

  it('关闭再打开保留会话，Escape 和关闭按钮通知父组件', async () => {
    wrapper = mountPanel()
    await wrapper.get('textarea').setValue('保留这条消息')
    await wrapper.get('[aria-label="发送给智能助手"]').trigger('click')
    await flushPromises()
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    expect(wrapper.get('.user .message-bubble').text()).toBe('保留这条消息')
    await wrapper.get('section').trigger('keydown', { key: 'Escape' })
    await wrapper.get('[aria-label="关闭智能助手"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(2)
  })
})
