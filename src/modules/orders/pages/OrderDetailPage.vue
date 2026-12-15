<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  Alert,
  Button,
  Card,
  Descriptions,
  DescriptionsItem,
  Empty,
  Result,
  Skeleton,
  Tag,
} from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CreditCardOutlined,
  ReloadOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons-vue'
import { orderApi } from '@/api/order/order.api'
import { paymentApi } from '@/api/payment/payment.api'
import { PaymentFeedback, useAlipayPayment } from '@/modules/payment'
import OrderSnapshotDialog from '../components/OrderSnapshotDialog.vue'
import OrderRefundDialog from '../components/OrderRefundDialog.vue'
import { toOrderDetail } from '../model/order.mapper'
import type { OrderDto } from '@/api/order/order.dto'
import { useAuthStore } from '@/modules/auth'
import { ReportButton } from '@/modules/reports'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { MarketUserMenu } from '@/modules/market'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { normalizeError } from '@/services/http/error'

const route = useRoute()
const auth = useAuthStore()
const order = ref<OrderDto | null>(null)
const detail = computed(() => order.value && toOrderDetail(order.value))
const loading = ref(false)
const failure = ref('')
const actionFailure = ref('')
const actionLoading = ref(false)
const refundOpen = ref(false)
const isBuyer = computed(() => Boolean(order.value && auth.user?.id === order.value.buyerId))
const isSeller = computed(() => Boolean(order.value && auth.user?.id === order.value.sellerId))
const awaitingHandover = computed(
  () =>
    isBuyer.value &&
    order.value?.orderStatus === 'WAITING_HANDOVER' &&
    order.value.paymentStatus === 'PAID',
)
const canComplete = computed(() => awaitingHandover.value && order.value?.refundStatus === 'NONE')
const canRefund = computed(
  () =>
    awaitingHandover.value &&
    (order.value?.refundStatus === 'NONE' || order.value?.refundStatus === 'FAILED'),
)
const statusLabels: Record<string, string> = {
  PENDING_PAYMENT: '待支付',
  WAITING_HANDOVER: '待交付',
  COMPLETED: '已完成',
  CLOSED: '已关闭',
}
const statusColor = computed(() =>
  order.value?.orderStatus === 'COMPLETED'
    ? 'success'
    : order.value?.orderStatus === 'CLOSED'
      ? 'default'
      : 'processing',
)
const {
  paymentState,
  paymentLoading,
  checkingPayment,
  paymentError,
  startPayment,
  refreshPayment,
  resetPayment,
} = useAlipayPayment((result) => {
  if (result.id === order.value?.id) order.value = result
})
let loadRevision = 0
const busy = computed(
  () => actionLoading.value || paymentLoading.value || checkingPayment.value || loading.value,
)

function setRefundOpen(open: boolean): void {
  refundOpen.value = open
  actionFailure.value = ''
}

async function load(): Promise<void> {
  const revision = ++loadRevision
  setRefundOpen(false)
  resetPayment()
  const id = Number(route.params.id)
  if (!Number.isSafeInteger(id) || id <= 0) {
    order.value = null
    failure.value = '订单编号无效。'
    return
  }
  loading.value = true
  failure.value = ''
  try {
    const result = await paymentApi.status(id)
    if (revision === loadRevision) order.value = result
  } catch (error) {
    if (revision === loadRevision) {
      failure.value = normalizeError(error).message
      order.value = null
    }
  } finally {
    if (revision === loadRevision) loading.value = false
  }
}

function pay(): void {
  if (!order.value || !isBuyer.value || actionLoading.value) return
  void startPayment(order.value.id)
}
function refund(reason: string): void {
  if (!refundOpen.value || !canRefund.value) return
  void runAction((id) => orderApi.refund(id, { reason }))
}

async function runAction(request: (id: number) => Promise<OrderDto>): Promise<void> {
  if (!order.value || busy.value) return
  actionLoading.value = true
  actionFailure.value = ''
  const currentId = order.value.id
  const revision = loadRevision
  try {
    const result = await request(currentId)
    if (revision === loadRevision && order.value?.id === currentId) {
      if (result.id !== currentId) {
        actionFailure.value = '返回的订单与当前订单不匹配，请刷新状态。'
        return
      }
      setRefundOpen(false)
      resetPayment()
      order.value = result
    }
  } catch (error) {
    if (revision === loadRevision && order.value?.id === currentId)
      actionFailure.value = normalizeError(error).message
  } finally {
    actionLoading.value = false
  }
}
watch(
  () => route.params.id,
  () => void load(),
  { immediate: true },
)
</script>

<template>
  <header class="order-toolbar">
    <div class="toolbar-inner">
      <RouterLink class="brand-link" :to="{ name: ROUTE_NAMES.market }" aria-label="循物市场首页">
        <BrandMark compact />
      </RouterLink>
      <RouterLink :to="{ name: ROUTE_NAMES.publish }">
        <Button type="primary">发布闲置</Button>
      </RouterLink>
      <MarketUserMenu />
    </div>
  </header>
  <main class="order-content" :aria-busy="loading">
    <RouterLink class="back-link" :to="{ name: ROUTE_NAMES.account, query: { panel: 'orders' } }">
      <ArrowLeftOutlined />返回订单列表
    </RouterLink>
    <Skeleton v-if="loading" active :paragraph="{ rows: 8 }" />
    <Result v-else-if="failure && !order" status="warning" title="订单加载失败" :sub-title="failure"
      ><template #extra
        ><Button type="primary" @click="load"><ReloadOutlined />重新加载</Button></template
      ></Result
    >
    <template v-else-if="order && detail">
      <div class="page-heading">
        <h1>订单详情</h1>
        <Tag :color="statusColor">{{ statusLabels[order.orderStatus] || '状态未知' }}</Tag>
        <ReportButton
          v-if="isBuyer || isSeller"
          target-type="ORDER"
          :target-id="order.id"
          :target-name="order.orderNo"
        />
      </div>
      <Alert
        v-if="actionFailure && !refundOpen"
        class="action-alert"
        type="error"
        show-icon
        :message="actionFailure"
        closable
        @close="actionFailure = ''"
      />
      <Card class="order-card" :bordered="false">
        <div class="item-summary">
          <img v-if="detail.cover" :src="detail.cover" alt="" />
          <div class="item-copy">
            <h2>{{ detail.title }}</h2>
            <span>商品编号 {{ order.itemId }}</span>
            <OrderSnapshotDialog :key="order.id" :order-id="order.id" />
          </div>
          <div class="amount">
            <span>订单金额</span>
            <strong>¥{{ detail.amount }}</strong>
          </div>
        </div>
        <div class="order-sections">
          <Descriptions
            v-for="(rows, title) in detail.sections"
            :key="title"
            :title="title"
            :column="1"
            :colon="false"
            size="small"
          >
            <DescriptionsItem v-for="[label, value] in rows" :key="label" :label="label">{{
              value
            }}</DescriptionsItem>
          </Descriptions>
        </div>
        <PaymentFeedback
          v-if="paymentState !== 'idle' || paymentError"
          :state="paymentState"
          :checking="checkingPayment"
          :error="paymentError"
          @check="refreshPayment"
        />
        <Alert
          v-if="order.refundStatus === 'PROCESSING'"
          class="action-alert"
          type="info"
          show-icon
          message="退款处理中，可点击“刷新状态”查看退款结果。"
        />
        <div class="order-actions" :class="{ 'handover-actions': canComplete }">
          <p class="participants">
            <SafetyCertificateOutlined />{{
              isBuyer ? '我是买家' : isSeller ? '我是卖家' : '交易参与方'
            }}
          </p>
          <Button :loading="loading" class="refresh-button" :disabled="busy" @click="load"
            ><ReloadOutlined />刷新状态</Button
          >
          <Button
            v-if="isBuyer && order.orderStatus === 'PENDING_PAYMENT'"
            danger
            :loading="actionLoading"
            :disabled="paymentLoading || checkingPayment"
            @click="runAction(orderApi.cancel)"
            ><CloseCircleOutlined />取消订单</Button
          >
          <Button
            v-if="
              isBuyer && order.orderStatus === 'PENDING_PAYMENT' && order.paymentStatus === 'UNPAID'
            "
            type="primary"
            :loading="paymentLoading"
            :disabled="actionLoading || checkingPayment"
            @click="pay"
            ><CreditCardOutlined />前往沙箱支付</Button
          >
          <Button v-if="canRefund" :disabled="busy" @click="setRefundOpen(true)">
            <RollbackOutlined />{{ order.refundStatus === 'FAILED' ? '重试退款' : '申请退款' }}
          </Button>
          <Button
            v-if="canComplete"
            type="primary"
            :loading="actionLoading && !refundOpen"
            :disabled="busy || refundOpen"
            @click="runAction(orderApi.complete)"
            ><CheckCircleOutlined />确认完成交易</Button
          >
        </div>
      </Card>
      <OrderRefundDialog
        v-if="refundOpen && canRefund"
        :amount="detail.amount"
        :previous-reason="order.refundStatus === 'FAILED' ? order.refundReason : null"
        :submitting="actionLoading"
        :failure="actionFailure"
        @cancel="setRefundOpen(false)"
        @submit="refund"
      />
    </template>
    <Empty v-else description="订单不存在" />
  </main>
</template>

<style scoped>
.order-toolbar {
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.toolbar-inner {
  display: flex;
  align-items: center;
  gap: 12px;
  width: min(1600px, calc(100% - 48px));
  margin: 0 auto;
  padding-block: 12px;
}
.brand-link {
  margin-right: auto;
  color: var(--color-text);
  text-decoration: none;
}
.order-content {
  max-width: 1000px;
  margin: 0 auto;
  padding: 24px;
}
.back-link {
  display: flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  margin-bottom: 16px;
  color: var(--color-text-secondary);
  text-decoration: none;
}
.back-link:hover {
  color: var(--color-primary);
}
.page-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}
.page-heading .ant-tag {
  margin-left: auto;
  margin-right: 0;
}
h1 {
  font-size: 24px;
  line-height: 34px;
}
.order-card {
  border: 1px solid var(--color-border-soft);
  border-radius: 12px;
}
.item-summary {
  display: flex;
  align-items: center;
  gap: 18px;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--color-border-soft);
}
.item-summary img {
  width: 100px;
  height: 100px;
  border-radius: var(--radius-control);
  object-fit: cover;
}
.item-copy,
.amount {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.item-copy h2 {
  font-size: 18px;
}
.item-copy > span,
.amount > span {
  color: var(--color-text-secondary);
  font-size: 13px;
}
.amount {
  margin-left: auto;
  align-items: flex-end;
  flex-shrink: 0;
}
.amount strong {
  color: var(--color-primary);
  font: 600 22px/1.4 var(--font-mono);
}
.order-sections {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 24px;
  padding: 22px 0 14px;
}
.order-sections :deep(.ant-descriptions-header) {
  margin-bottom: 14px;
}
.order-sections :deep(.ant-descriptions-item-label) {
  min-width: 94px;
  color: var(--color-text-secondary);
}
.order-sections :deep(.ant-descriptions-item-content) {
  overflow-wrap: anywhere;
}
.participants {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-right: auto;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.order-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 20px;
  border-top: 1px solid var(--color-border-soft);
}
.action-alert {
  margin-bottom: 16px;
}
@media (max-width: 950px) {
  .order-sections {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
@media (max-width: 767px) {
  .toolbar-inner {
    width: calc(100% - 32px);
    gap: 8px;
  }
  .order-content {
    padding: 20px 16px;
  }
  .order-card :deep(.ant-card-body) {
    padding: 16px;
  }
  .item-summary {
    flex-wrap: wrap;
    gap: 12px;
    padding-bottom: 16px;
  }
  .item-summary img {
    width: 80px;
    height: 80px;
  }
  .item-copy {
    flex: 1 1 130px;
  }
  .amount {
    width: 100%;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  .participants {
    width: 100%;
  }
  .order-actions .ant-btn {
    flex: 1;
    padding-inline: 10px;
  }
  .handover-actions .participants {
    width: auto;
    flex: 1 0 50%;
  }
  .handover-actions .refresh-button {
    flex: none;
  }
  .handover-actions .ant-btn:not(.refresh-button) {
    flex: 1 0 42%;
    padding-inline: 4px;
  }
}
</style>
