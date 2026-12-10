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
  it('快捷问题只填入草稿，发送后可新建并通过历史列表切回', async () => {
    wrapper = mountPanel()
    await wrapper.get('.question-card').trigger('click')
    expect(wrapper.get('textarea').element.value).toBe('怎么发布我的第一件闲置？')
    expect(wrapper.find('.message-list').exists()).toBe(false)
    await wrapper.get('[aria-label="发送给智能助手"]').trigger('click')
    await flushPromises()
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
