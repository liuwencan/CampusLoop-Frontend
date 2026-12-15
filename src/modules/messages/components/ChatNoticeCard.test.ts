import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { ChatMessageDto } from '@/api/chat/chat.dto'
import { orderApi } from '@/api/order/order.api'
import type { OrderDto } from '@/api/order/order.dto'
import { messagePreview, toChatMessage } from '../model/chat.mapper'
import { toChatNotice } from '../model/notice.mapper'
import frames from '../fixtures/notices.json'
import ChatNoticeCard from './ChatNoticeCard.vue'

const samples = frames.map(({ data }) => ({ ...data, messageType: 'NOTICE' as const }))
const expiring = samples.find((entry) => entry.noticeType === 'ORDER_PAYMENT_EXPIRING')!
function render(dto: ChatMessageDto, preview = false) {
  return mount(ChatNoticeCard, {
    props: { notice: toChatNotice(dto), text: dto.content || '', preview },
  })
}
afterEach(() => vi.useRealTimers())

describe('系统通知卡片', () => {
  it.each(samples)('渲染后端样例 $noticeType，保留消息摘要与白名单动作', async (dto) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T06:44:00Z'))
    const chat = toChatMessage(dto, dto.receiverId)
    expect(messagePreview(chat)).toBe(dto.content)
    expect(chat.product).toBeUndefined()
    const wrapper = render(dto)
    expect(wrapper.text()).toContain(dto.extra.title)
    expect(wrapper.text()).toContain(dto.content)
    expect(wrapper.classes()).toContain(dto.extra.level)
    if (dto.extra.reason) expect(wrapper.text()).toContain(dto.extra.reason)
    if (dto.extra.item) {
      expect(wrapper.text()).toContain(dto.extra.item.title)
      expect(wrapper.text()).toContain('¥' + dto.extra.item.price.toFixed(2))
    } else expect(wrapper.find('.snapshot').exists()).toBe(false)
    if (dto.extra.orderNo) expect(wrapper.text()).toContain(dto.extra.orderNo)
    const action = dto.extra.action
    if (action) {
      expect(wrapper.get('button').text()).toContain(action.text)
      await wrapper.get('button').trigger('click')
      expect(wrapper.emitted('open')?.[0]?.[0]).toMatchObject({
        type: action.type,
        text: action.text,
      })
    } else expect(wrapper.find('button').exists()).toBe(false)
    wrapper.unmount()
  })
  it('失败图片显示占位，未知通知和动作只展示纯文本，不推断目标', async () => {
    const dto = samples[0]!
    const wrapper = render(dto)
    await wrapper.get('img').trigger('error')
    expect(wrapper.find('.placeholder').exists()).toBe(true)
    const extra = {
      ...dto.extra,
      title: '<b>公告</b>',
      action: { type: 'UNKNOWN', text: '跳转', targetId: 10 },
    }
    await wrapper.setProps({
      notice: toChatNotice({ ...dto, extra }),
      text: '<script>测试</script>',
    })
    expect(wrapper.find('button, script').exists()).toBe(false)
    expect(wrapper.text()).toContain('<b>公告</b>')
    expect(toChatNotice({ ...dto, noticeType: 'NEW' })).toEqual({
      title: dto.extra.title,
      level: dto.extra.level,
    })
    expect(toChatNotice({ ...dto, extra: null }).title).toBe('系统通知')
    wrapper.unmount()
  })
  it('按北京时间倒计时，到期只查一次订单，历史记录和预览不触发查询', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-15T06:45:47Z'))
    const detail = vi
      .spyOn(orderApi, 'detail')
      .mockResolvedValue({ orderStatus: 'CLOSED' } as OrderDto)
    const temporary = render(expiring, true)
    expect(temporary.find('button').exists()).toBe(false)
    const wrapper = render(expiring)
    expect(wrapper.text()).toContain('14:45:48')
    expect(wrapper.text()).toContain('剩余 0 分 2 秒')
    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.text()).toContain('订单已关闭')
    expect(wrapper.get('button').text()).toContain('查看订单')
    const history = render(expiring)
    await vi.advanceTimersByTimeAsync(5000)
    expect(detail).toHaveBeenCalledExactlyOnceWith(40)
    for (const instance of [wrapper, history, temporary]) instance.unmount()
  })
})
