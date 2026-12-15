import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import AssistantMarkdown from './AssistantMarkdown.vue'

it('仅在生成期间补全临时标记，不把未完成的链接变成可点击地址', async () => {
  const wrapper = mount(AssistantMarkdown, {
    props: { content: '[查看订单](/ord', streaming: true },
  })
  expect(wrapper.text()).toBe('查看订单')
  expect(wrapper.find('a').exists()).toBe(false)
  await wrapper.setProps({ content: '[查看订单](/orders) **进行中' })
  expect(wrapper.get('a').attributes('href')).toBe('/orders')
  expect(wrapper.get('strong').text()).toBe('进行中')
  await wrapper.setProps({ streaming: false })
  expect(wrapper.text()).toContain('**进行中')
  wrapper.unmount()
})

it('表格和代码块可排版，原始 HTML 按文本展示，图片只显示链接', () => {
  const content = [
    '| 商品 | 价格 |',
    '| --- | --- |',
    '| 书 | 15 元 |',
    '',
    '```ts',
    'const price = 15',
    '```',
    '',
    '<b>原始文本</b> [其他协议](custom:example)',
    '',
    '![实物图](https://example.org/book.png)',
  ].join('\n')
  const wrapper = mount(AssistantMarkdown, { props: { content, streaming: false } })
  expect(wrapper.get('tbody tr').text()).toContain('15 元')
  expect(wrapper.get('pre code').text()).toBe('const price = 15')
  expect(wrapper.text()).toContain('<b>原始文本</b>')
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.findAll('a')).toHaveLength(1)
  expect(wrapper.get('a').attributes('rel')).toBe('noopener noreferrer')
  expect(wrapper.get('a').attributes('href')).toBe('https://example.org/book.png')
  wrapper.unmount()
})
