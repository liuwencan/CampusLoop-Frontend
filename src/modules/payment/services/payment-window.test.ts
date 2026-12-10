import { afterEach, describe, expect, it, vi } from 'vitest'
import { openPaymentWindow } from './payment-window'

afterEach(() => vi.restoreAllMocks())

describe('独立支付窗口', () => {
  it('隔离 opener，并写入完整文档以执行 SDK 自动提交脚本', () => {
    const document = {
      title: '',
      body: { textContent: '' },
      open: vi.fn(),
      write: vi.fn(),
      close: vi.fn(),
    }
    const popup = { closed: false, opener: window, document, close: vi.fn(), focus: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    const paymentWindow = openPaymentWindow()
    expect(popup.opener).toBeNull()
    const html = '<form></form><script>document.forms[0].submit()</script>'
    paymentWindow.render(html)
    expect(document.open).toHaveBeenCalledOnce()
    expect(document.write).toHaveBeenCalledWith(html)
    expect(document.close).toHaveBeenCalledOnce()
  })

  it('窗口被拦截时报告明确错误', () => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    expect(() => openPaymentWindow()).toThrow('支付窗口被拦截')
  })

  it('用户提前关闭窗口时不写入 HTML', () => {
    const popup = {
      closed: true,
      opener: window,
      document: { title: '', body: { textContent: '' }, write: vi.fn() },
      close: vi.fn(),
      focus: vi.fn(),
    }
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    const paymentWindow = openPaymentWindow()
    expect(() => paymentWindow.render('<form></form>')).toThrow('支付窗口已关闭')
    expect(popup.document.write).not.toHaveBeenCalled()
  })
})
