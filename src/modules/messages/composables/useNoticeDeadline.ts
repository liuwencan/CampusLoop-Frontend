import { computed, ref, watch } from 'vue'
import { orderApi } from '@/api/order/order.api'

const deadlineFormat = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function useNoticeDeadline(
  deadline: () => number | undefined,
  orderId: () => number | undefined,
) {
  const seconds = ref(0)
  const status = ref('')
  const deadlineText = computed(() => (deadline() ? deadlineFormat.format(deadline()) : ''))
  const countdown = computed(() => {
    if (!seconds.value) return status.value || '付款时间已到'
    return '剩余 ' + Math.floor(seconds.value / 60) + ' 分 ' + (seconds.value % 60) + ' 秒'
  })
  watch(
    [deadline, orderId],
    ([end, id], _, onCleanup) => {
      status.value = ''
      seconds.value = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : 0
      // 打开历史记录时不批量查询过期订单，只有正在倒计时的正式卡片到期才刷新。
      if (!end || !id || !seconds.value) return
      let disposed = false
      const timer = setInterval(async () => {
        seconds.value = Math.max(0, Math.ceil((end - Date.now()) / 1000))
        if (seconds.value) return
        clearInterval(timer)
        try {
          const order = await orderApi.detail(id)
          if (disposed) return
          if (order.orderStatus === 'CLOSED') status.value = '订单已关闭'
          else if (order.paymentStatus === 'PAID') status.value = '已付款'
        } catch {
          if (!disposed) status.value = '状态更新失败，请查看订单'
        }
      }, 1000)
      onCleanup(() => {
        disposed = true
        clearInterval(timer)
      })
    },
    { immediate: true },
  )
  return { deadlineText, countdown, expired: computed(() => !!deadline() && !seconds.value) }
}
