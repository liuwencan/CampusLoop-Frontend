import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ChatComposer from './ChatComposer.vue'

describe('消息输入核心交互', () => {
  it('Enter 发送，Shift + Enter 和中文输入法确认不会误发消息', async () => {
    const wrapper = mount(ChatComposer, { props: { draft: '明天可以面交吗？' } })
    const input = wrapper.get('textarea')
    await input.trigger('keydown', { key: 'Enter', shiftKey: true })
    await input.trigger('keydown', { key: 'Enter', isComposing: true })
    await input.trigger('compositionstart')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toBeUndefined()
    await input.trigger('compositionend')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toHaveLength(1)
    wrapper.unmount()
  })

  it('空白输入无法发送，快捷提问仅填入草稿，发送商品使用独立事件', async () => {
    const wrapper = mount(ChatComposer, { props: { draft: '   ', canShareProduct: true } })
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('send')).toBeUndefined()
    expect(wrapper.get('.composer-footer button').attributes('disabled')).toBeDefined()
    await wrapper.get('.quick-replies button').trigger('click')
    expect(wrapper.emitted('update:draft')?.[0]).toEqual(['你好，请问还在吗？'])
    expect(wrapper.emitted('send')).toBeUndefined()
    await wrapper.get('.share-product').trigger('click')
    expect(wrapper.emitted('shareProduct')).toHaveLength(1)
    wrapper.unmount()
  })
})
