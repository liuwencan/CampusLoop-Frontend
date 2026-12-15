<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Alert, Button, Empty, Skeleton, Tag } from 'ant-design-vue'
import { ArrowRightOutlined, EnvironmentOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useAuthStore } from '@/modules/auth'
import { ReportButton } from '@/modules/reports'
import { itemImageUrl } from '@/shared/utils/item-image'
import { orderApi } from '@/api/order/order.api'
import type { OrderDto } from '@/api/order/order.dto'
import { normalizeError } from '@/services/http/error'
import type { OrderListItem, OrderListStatus } from '../types/order.types'
import { refundLabel } from '../model/order.mapper'

type Filter = 'ALL' | OrderListStatus
const router = useRouter()
const auth = useAuthStore()
const filter = ref<Filter>('ALL')
const feedback = ref('')
const tabs: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'PENDING_PAYMENT', label: '待支付' },
  { value: 'WAITING_HANDOVER', label: '待交付' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'CLOSED', label: '已关闭' },
]
const orders = ref<OrderListItem[]>([])
const loading = ref(false)
const failure = ref('')
const statusMeta: Record<
  OrderListStatus,
  { label: string; color: string; primary?: string; secondary?: string }
> = {
  PENDING_PAYMENT: {
    label: '待支付',
    color: 'warning',
    primary: '立即支付',
    secondary: '取消订单',
  },
  WAITING_HANDOVER: {
    label: '待交付',
    color: 'processing',
    primary: '查看详情',
  },
  COMPLETED: { label: '已完成', color: 'success' },
  CLOSED: { label: '已关闭', color: 'default' },
}
function toOrderListItem(order: OrderDto): OrderListItem {
  return {
    id: order.id,
    canReport: auth.user?.id === order.buyerId || auth.user?.id === order.sellerId,
    role: auth.user?.id === order.sellerId ? 'seller' : 'buyer',
    status: order.orderStatus,
    orderNo: order.orderNo,
    createdAt: order.paymentDeadlineAt
      ? `支付截止 ${order.paymentDeadlineAt.replace('T', ' ')}`
      : '--',
    title: order.snapshot?.title || order.itemTitle || '商品快照',
    location: order.meetupLocation || '待约定面交地点',
    price: Number(order.orderAmount),
    refund: refundLabel(order.refundStatus),
    image: itemImageUrl(order.itemImageUrls[0] || ''),
  }
}
async function loadOrders(): Promise<void> {
  loading.value = true
  failure.value = ''
  try {
    orders.value = (await orderApi.list()).map(toOrderListItem)
  } catch (error) {
    failure.value = normalizeError(error).message
    orders.value = []
  } finally {
    loading.value = false
  }
}
onMounted(() => void loadOrders())
const visibleOrders = computed(() =>
  orders.value.filter((order) => filter.value === 'ALL' || order.status === filter.value),
)
function openDetail(order: OrderListItem): void {
  void router.push({ name: ROUTE_NAMES.orderDetail, params: { id: order.id } })
}
async function runAction(order: OrderListItem, action: string): Promise<void> {
  if (action !== '取消订单' || order.role !== 'buyer') return openDetail(order)
  try {
    const result = await orderApi.cancel(order.id)
    orders.value = orders.value.map((entry) =>
      entry.id === order.id ? toOrderListItem(result) : entry,
    )
    feedback.value = `${order.orderNo}：订单状态已更新`
  } catch (error) {
    feedback.value = normalizeError(error).message
  }
}
function resetFilters(): void {
  filter.value = 'ALL'
}
</script>

<template>
  <section id="orders-content" class="orders-content" aria-label="我的订单" tabindex="-1">
    <Alert
      v-if="failure"
      class="feedback-alert"
      type="error"
      show-icon
      :message="failure"
      closable
      @close="loadOrders"
    />
    <Alert
      v-if="feedback"
      class="feedback-alert"
      type="success"
      show-icon
      closable
      :message="feedback"
      @close="feedback = ''"
    />
    <div class="orders-toolbar">
      <nav class="order-tabs" aria-label="订单状态筛选">
        <Button
          v-for="tab in tabs"
          :key="tab.value"
          :type="filter === tab.value ? 'primary' : 'text'"
          :aria-pressed="filter === tab.value"
          @click="filter = tab.value"
          >{{ tab.label }}</Button
        >
      </nav>
      <span class="order-count">共 {{ visibleOrders.length }} 笔订单</span>
    </div>
    <section v-if="loading" class="empty-panel" aria-label="正在加载订单">
      <Skeleton active />
    </section>
    <section v-else-if="visibleOrders.length" class="order-list" aria-label="订单列表">
      <article v-for="order in visibleOrders" :key="order.id" class="order-card">
        <div class="order-card-header">
          <div class="order-meta">
            <Tag color="blue">{{ order.role === 'buyer' ? '我买到的' : '我卖出的' }}</Tag><span
              class="order-number"
              >订单号 #{{ order.orderNo }}</span
            ><span class="created-at">{{ order.createdAt }}</span>
            <ReportButton
              v-if="order.canReport"
              target-type="ORDER"
              :target-id="order.id"
              :target-name="order.orderNo"
            />
          </div>
          <Tag :color="statusMeta[order.status].color">{{ statusMeta[order.status].label }}</Tag>
        </div>
        <div class="order-card-body">
          <button class="product-summary" type="button" @click="openDetail(order)">
            <img v-if="order.image" :src="order.image" :alt="order.title" loading="lazy" /><span
              class="product-copy"
              ><strong>{{ order.title }}</strong
              ><span class="product-details"
                ><EnvironmentOutlined />{{ order.location
                }}<i>退款状态：{{ order.refund }}</i></span
              ></span
            >
          </button>
          <div class="order-actions">
            <strong class="order-price">¥{{ order.price.toFixed(2) }}</strong>
            <div class="action-row">
              <Button
                v-if="order.role === 'buyer' && statusMeta[order.status].secondary"
                size="small"
                @click="runAction(order, statusMeta[order.status].secondary!)"
                >{{ statusMeta[order.status].secondary }}</Button><Button
                size="small"
                :type="
                  order.role === 'buyer' &&
                  statusMeta[order.status].primary &&
                  statusMeta[order.status].primary !== '查看详情'
                    ? 'primary'
                    : 'default'
                "
                @click="runAction(order, statusMeta[order.status].primary || '查看详情')"
                >{{
                  order.role === 'buyer'
                    ? statusMeta[order.status].primary || '查看详情'
                    : '查看详情'
                }}</Button
              >
            </div>
          </div>
        </div>
      </article>
    </section>
    <section v-else class="empty-panel">
      <Empty description="暂无该状态下的订单"
        ><p>可以切换其他状态，或前往校园市场浏览最新上架商品。</p>
        <Button @click="resetFilters">查看全部订单</Button
        ><RouterLink :to="{ name: ROUTE_NAMES.market }"
          ><Button type="primary">去市场逛逛<ArrowRightOutlined /></Button></RouterLink
      ></Empty>
    </section>
  </section>
</template>

<style scoped>
.orders-content {
  min-width: 0;
}
.feedback-alert {
  margin-bottom: 18px;
}
.orders-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--color-border-soft);
}
.order-count {
  flex-shrink: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.order-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.order-tabs .ant-btn {
  height: 32px;
  padding-inline: 16px;
  border-radius: 20px;
  font-size: 12px;
  box-shadow: none;
}
.order-tabs .ant-btn-text {
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
}
.order-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.order-card {
  padding: 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 14px;
  background: var(--color-surface);
  transition:
    border-color 150ms,
    box-shadow 150ms;
}
.order-card:hover {
  border-color: var(--color-primary-border);
  box-shadow: 0 6px 18px var(--color-card-shadow);
}
.order-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-surface-container);
}
.order-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}
.order-meta .ant-tag,
.order-card-header > .ant-tag {
  margin: 0;
  border: 0;
  border-radius: 18px;
  font-size: 11px;
}
.order-number {
  font-family: var(--font-mono);
  font-size: 12px;
}
.created-at {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 11px;
}
.order-card-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding-top: 14px;
}
.product-summary {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}
.product-summary img {
  width: 96px;
  height: 72px;
  flex-shrink: 0;
  border-radius: 10px;
  object-fit: cover;
  background: var(--color-surface-low);
}
.product-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
}
.product-copy > strong {
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.product-details {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.product-details i {
  font-style: normal;
}
.order-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  flex-shrink: 0;
}
.order-price {
  color: var(--color-primary);
  font: 600 17px/24px var(--font-mono);
}
.action-row {
  display: flex;
  gap: 8px;
}
.action-row .ant-btn {
  min-width: 68px;
  height: 30px;
  font-size: 11px;
  box-shadow: none;
}
.empty-panel {
  display: grid;
  place-items: center;
  min-height: 340px;
  padding: 32px;
  border: 1px solid var(--color-border-soft);
  border-radius: 14px;
  background: var(--color-surface);
}
.empty-panel p {
  margin-bottom: 18px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.empty-panel .ant-btn {
  margin-inline: 4px;
}
.demo-note {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-top: 22px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
@media (max-width: 767px) {
  .order-tabs {
    overflow-x: auto;
    flex-wrap: nowrap;
  }
  .order-tabs .ant-btn {
    flex-shrink: 0;
  }
  .order-card {
    padding: 13px;
  }
  .order-card-body {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }
  .product-summary {
    width: 100%;
  }
  .order-actions {
    width: 100%;
    align-items: stretch;
    flex-direction: row;
    justify-content: space-between;
  }
  .action-row {
    justify-content: flex-end;
  }
  .product-copy > strong {
    white-space: normal;
  }
}
</style>
