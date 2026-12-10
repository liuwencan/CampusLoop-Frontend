<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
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
  SafetyCertificateOutlined,
} from '@ant-design/icons-vue'
import { orderApi } from '@/api/order/order.api'
import { paymentApi } from '@/api/payment/payment.api'
import { PaymentFeedback, useAlipayPayment } from '@/modules/payment'
import { conditionLabel } from '@/modules/market/constants/market'
import type { OrderDto } from '@/api/order/order.dto'
import { useAuthStore } from '@/modules/auth'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketActionDialog from '@/modules/market/components/MarketActionDialog.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { normalizeError } from '@/services/http/error'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const order = ref<OrderDto | null>(null)
const loading = ref(false)
const failure = ref('')
const actionFailure = ref('')
const actionLoading = ref(false)
const activeDialog = ref<'orders' | 'rules' | null>(null)
const isBuyer = computed(() => Boolean(order.value && auth.user?.id === order.value.buyerId))
const isSeller = computed(() => Boolean(order.value && auth.user?.id === order.value.sellerId))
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

async function load(): Promise<void> {
  const revision = ++loadRevision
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
async function runAction(action: 'cancel' | 'complete'): Promise<void> {
  if (!order.value || actionLoading.value || paymentLoading.value || checkingPayment.value) return
  actionLoading.value = true
  actionFailure.value = ''
  const currentId = order.value.id
  try {
    const result =
      action === 'cancel' ? await orderApi.cancel(currentId) : await orderApi.complete(currentId)
    if (order.value?.id === currentId) {
      resetPayment()
      order.value = result
    }
  } catch (error) {
    if (order.value?.id === currentId) actionFailure.value = normalizeError(error).message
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
  <div class="order-layout">
    <div class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar
      view="orders"
      @navigate="router.push({ name: ROUTE_NAMES.market })"
      @action="activeDialog = $event"
    />
    <div class="order-workspace">
      <header class="order-toolbar">
        <div class="toolbar-inner">
          <Button
            type="text"
            @click="router.push({ name: ROUTE_NAMES.account, query: { panel: 'orders' } })"
            ><ArrowLeftOutlined />返回订单列表</Button
          >
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }"
              ><Button type="primary">发布闲置</Button></RouterLink
            ><MarketUserMenu />
          </div>
        </div>
      </header>
      <main class="order-content" :aria-busy="loading">
        <Skeleton v-if="loading" active :paragraph="{ rows: 8 }" />
        <Result
          v-else-if="failure && !order"
          status="warning"
          title="订单加载失败"
          :sub-title="failure"
          ><template #extra
            ><Button type="primary" @click="load"><ReloadOutlined />重新加载</Button></template
          ></Result
        >
        <template v-else-if="order">
          <div class="page-heading">
            <div>
              <h1>订单详情</h1>
              <span class="order-number">{{ order.orderNo }}</span>
            </div>
            <Tag :color="statusColor">{{
              statusLabels[order.orderStatus] || order.orderStatus
            }}</Tag>
          </div>
          <Alert
            v-if="actionFailure"
            class="action-alert"
            type="error"
            show-icon
            :message="actionFailure"
            closable
            @close="actionFailure = ''"
          />
          <Card class="order-card" :bordered="false">
            <h2>商品快照</h2>
            <h3>{{ order.snapshot?.title || order.itemTitle || '商品快照' }}</h3>
            <p class="description">
              {{ order.snapshot?.description || order.itemDescription || '下单时未提供描述。' }}
            </p>
            <Descriptions :column="1" bordered size="small">
              <DescriptionsItem label="订单编号">{{ order.orderNo }}</DescriptionsItem>
              <DescriptionsItem label="商品编号">{{ order.itemId }}</DescriptionsItem>
              <DescriptionsItem label="成交价格"
                ><strong class="price"
                  >¥{{ Number(order.orderAmount).toFixed(2) }}</strong
                ></DescriptionsItem
              >
              <DescriptionsItem label="商品成色">{{
                conditionLabel(order.snapshot?.conditionLevel || '') || '未提供'
              }}</DescriptionsItem>
              <DescriptionsItem label="交易方式">校内面交</DescriptionsItem>
              <DescriptionsItem label="支付状态">{{ order.paymentStatus }}</DescriptionsItem>
              <DescriptionsItem label="退款状态">{{ order.refundStatus }}</DescriptionsItem>
              <DescriptionsItem label="支付截止">{{
                order.paymentDeadlineAt?.replace('T', ' ') || '无'
              }}</DescriptionsItem>
            </Descriptions>
            <p class="participants">
              <SafetyCertificateOutlined />{{
                isBuyer ? '我是买家' : isSeller ? '我是卖家' : '交易参与方'
              }}
            </p>
            <PaymentFeedback
              v-if="paymentState !== 'idle' || paymentError"
              :state="paymentState"
              :checking="checkingPayment"
              :error="paymentError"
              @check="refreshPayment"
            />
            <div class="order-actions">
              <Button
                :loading="loading"
                :disabled="actionLoading || paymentLoading || checkingPayment"
                @click="load"
                ><ReloadOutlined />刷新状态</Button
              >
              <Button
                v-if="isBuyer && order.orderStatus === 'PENDING_PAYMENT'"
                danger
                :loading="actionLoading"
                :disabled="paymentLoading || checkingPayment"
                @click="runAction('cancel')"
                ><CloseCircleOutlined />取消订单</Button
              >
              <Button
                v-if="
                  isBuyer &&
                  order.orderStatus === 'PENDING_PAYMENT' &&
                  order.paymentStatus === 'UNPAID'
                "
                type="primary"
                :loading="paymentLoading"
                :disabled="actionLoading || checkingPayment"
                @click="pay"
                ><CreditCardOutlined />前往沙箱支付</Button
              >
              <Button
                v-if="
                  isBuyer &&
                  order.orderStatus === 'WAITING_HANDOVER' &&
                  order.paymentStatus === 'PAID' &&
                  order.refundStatus === 'NONE'
                "
                type="primary"
                :loading="actionLoading"
                @click="runAction('complete')"
                ><CheckCircleOutlined />确认完成交易</Button
              >
            </div>
          </Card>
        </template>
        <Empty v-else description="订单不存在" />
      </main>
    </div>
    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
  </div>
</template>

<style scoped>
.order-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.order-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.order-toolbar {
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--color-border-soft);
  background: var(--color-background);
}
.toolbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 24px;
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.order-content {
  max-width: 1000px;
  margin: 0 auto;
  padding: 24px;
}
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}
h1 {
  font-size: 24px;
  line-height: 34px;
}
h2 {
  margin-bottom: 18px;
  font-size: 18px;
}
h3 {
  font-size: 16px;
}
.order-number {
  color: var(--color-text-secondary);
  font: 12px/20px var(--font-mono);
}
.order-card {
  border: 1px solid var(--color-border-soft);
  border-radius: 12px;
}
.description {
  margin: 8px 0 20px;
  white-space: pre-wrap;
  line-height: 1.8;
  color: var(--color-text-secondary);
}
.price {
  color: var(--color-primary);
  font-family: var(--font-mono);
}
.participants {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 20px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.order-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}
.action-alert {
  margin-bottom: 16px;
}
@media (max-width: 767px) {
  .order-layout {
    display: flex;
    flex-direction: column;
  }
  .mobile-brand {
    display: block;
    padding: 16px 20px;
    background: var(--color-surface);
  }
  .toolbar-inner {
    flex-wrap: wrap;
    padding: 12px 16px;
  }
  .order-content {
    padding: 20px 16px;
  }
  .page-heading {
    align-items: flex-start;
  }
}
</style>
