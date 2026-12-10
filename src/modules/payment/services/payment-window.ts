import { ApiError } from '@/services/http/error'

export interface PaymentWindow {
  readonly closed: boolean
  render: (html: string) => void
  close: () => void
  focus: () => void
}

/** 必须在用户点击时同步打开，不能等下单或支付请求返回后再打开。 */
export function openPaymentWindow(): PaymentWindow {
  const popup = window.open('', '_blank')
  if (!popup) throw new ApiError('支付窗口被拦截，请允许弹出窗口后重试。', 'PAYMENT_WINDOW_BLOCKED')
  // 切断支付窗口对主站窗口的直接访问。
  popup.opener = null
  popup.document.title = '正在打开支付宝沙箱支付'
  popup.document.body.textContent = '正在准备支付页面，请稍候…'
  return {
    get closed() {
      return popup.closed
    },
    render(html) {
      if (popup.closed)
        throw new ApiError('支付窗口已关闭，请重新发起支付。', 'PAYMENT_WINDOW_CLOSED')
      // v-html 不会执行 SDK 的自动提交脚本，须在独立文档中执行完整表单。
      popup.document.open()
      popup.document.write(html)
      popup.document.close()
    },
    close: () => popup.close(),
    focus: () => popup.focus(),
  }
}
