<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Alert, Button, Empty, Input, Skeleton, Tag } from 'ant-design-vue'
import {
  ArrowRightOutlined,
  EnvironmentOutlined,
  PlusCircleOutlined,
  ProfileOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useAuthStore } from '@/modules/auth'
import { orderApi } from '@/api/order/order.api'
import type { OrderDto } from '@/api/order/order.dto'
import { normalizeError } from '@/services/http/error'
import type { OrderListItem, OrderListStatus } from '../types/order.types'

type Filter = 'ALL' | OrderListStatus
const router = useRouter()
const auth = useAuthStore()
const props = defineProps<{ embedded?: boolean }>()
const keyword = ref('')
const filter = ref<Filter>('ALL')
const feedback = ref('')
const tabs: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: '全部' },
  { value: 'PENDING_PAYMENT', label: '待支付' },
  { value: 'WAITING_SELLER_CONFIRMATION', label: '待卖家确认' },
  { value: 'WAITING_HANDOVER', label: '待交付' },
  { value: 'RECEIVED', label: '已收货' },
  { value: 'COMPLETED', label: '已完成' },
  { value: 'CANCELLED', label: '已取消' },
  { value: 'EXPIRED', label: '已超时' },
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
  WAITING_SELLER_CONFIRMATION: {
    label: '待卖家确认',
    color: 'warning',
    primary: '接受订单',
    secondary: '拒绝订单',
  },
  WAITING_HANDOVER: {
    label: '待交付',
    color: 'processing',
    primary: '查看详情',
  },
  RECEIVED: { label: '已收货', color: 'processing', primary: '完成订单' },
  COMPLETED: { label: '已完成', color: 'success' },
  CANCELLED: { label: '已取消', color: 'default' },
  EXPIRED: { label: '已超时', color: 'default' },
}
function toOrderListItem(order: OrderDto): OrderListItem {
  const status =
    order.orderStatus === 'PAID_WAITING_SELLER'
      ? 'WAITING_SELLER_CONFIRMATION'
      : order.orderStatus === 'EXPIRED'
        ? 'EXPIRED'
        : (order.orderStatus as OrderListStatus)
  return {
    id: String(order.id),
    role: auth.user?.id === order.sellerId ? 'seller' : 'buyer',
    status,
    orderNo: order.orderNo,
    createdAt: order.paymentDeadlineAt
      ? `支付截止 ${order.paymentDeadlineAt.replace('T', ' ')}`
      : '--',
    title: order.snapshotTitle || '商品快照',
    location: '校内面交（详情中查看）',
    price: Number(order.dealPrice),
    refund: order.refundStatus || '无退款',
    image: '',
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
const visibleOrders = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  return orders.value.filter((order) => {
    const statusMatch = filter.value === 'ALL' || order.status === filter.value
    const textMatch =
      !query || `${order.orderNo} ${order.title} ${order.location}`.toLowerCase().includes(query)
    return statusMatch && textMatch
  })
})
function openDetail(order: OrderListItem): void {
  void router.push({ name: ROUTE_NAMES.orderDetail, params: { id: order.id } })
}
async function runAction(order: OrderListItem, action: string): Promise<void> {
  if (action === '查看详情') return openDetail(order)
  try {
    const id = Number(order.id)
    let result: OrderDto
    if (action === '取消订单') result = await orderApi.cancel(id)
    else if (action === '拒绝订单') result = await orderApi.reject(id, '暂时无法完成交易')
    else if (action === '接受订单') result = await orderApi.accept(id)
    else if (action === '确认收货') result = await orderApi.receive(id)
    else if (action === '完成订单') result = await orderApi.complete(id)
    else if (action === '立即支付') result = await orderApi.pay(id, `pay-${order.id}`)
    else return
    const next = toOrderListItem(result)
    orders.value = orders.value.map((entry) => (entry.id === order.id ? next : entry))
    feedback.value = `${order.orderNo}：${action}已完成`
  } catch (error) {
    feedback.value = normalizeError(error).message
  }
}
function navigateMarket(): void {
  void router.push({ name: ROUTE_NAMES.market })
}
function resetFilters(): void {
  filter.value = 'ALL'
  keyword.value = ''
}
</script>

<template>
  <div class="orders-layout" :class="{ embedded: props.embedded }">
    <a v-if="!props.embedded" class="skip-link" href="#orders-content">跳到订单列表</a>
    <div v-if="!props.embedded" class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar
      v-if="!props.embedded"
      view="orders"
      @navigate="navigateMarket"
      @action="navigateMarket"
    />
    <div class="orders-workspace">
      <header v-if="!props.embedded" class="orders-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="orders-search"
            placeholder="搜索订单号或商品标题..."
            aria-label="搜索订单号或商品标题"
            allow-clear
            ><template #prefix><SearchOutlined /></template
          ></Input>
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }"
              ><Button type="primary"><PlusCircleOutlined />发布闲置</Button></RouterLink
            ><MarketUserMenu />
          </div>
        </div>
      </header>
      <main id="orders-content" class="orders-content" tabindex="-1">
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
        <section class="orders-heading">
          <div>
            <h1>我的订单</h1>
            <p>统一查看我买到的与我卖出的校园交易订单，按状态执行后续操作。</p>
          </div>
          <span>共 {{ visibleOrders.length }} 笔订单</span>
        </section>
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
              </div>
              <Tag :color="statusMeta[order.status].color">{{
                statusMeta[order.status].label
              }}</Tag>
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
                    v-if="statusMeta[order.status].secondary"
                    size="small"
                    @click="runAction(order, statusMeta[order.status].secondary!)"
                    >{{ statusMeta[order.status].secondary }}</Button><Button
                    size="small"
                    :type="
                      statusMeta[order.status].primary &&
                      statusMeta[order.status].primary !== '查看详情'
                        ? 'primary'
                        : 'default'
                    "
                    @click="runAction(order, statusMeta[order.status].primary || '查看详情')"
                    >{{ statusMeta[order.status].primary || '查看详情' }}</Button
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
        <p class="demo-note"><ProfileOutlined />订单状态和操作均来自 CampusLoop 后端。</p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.orders-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.orders-layout.embedded {
  display: block;
  min-height: 0;
}
.orders-layout.embedded .orders-content {
  padding: 0;
}
.orders-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.orders-toolbar {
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
  gap: 24px;
  padding: 12px 24px;
}
.orders-search {
  max-width: 580px;
  min-height: 40px;
  border-radius: 24px;
  background: var(--color-surface-low);
  padding-inline: 15px;
}
.orders-search :deep(.ant-input) {
  background: transparent;
  font-size: 13px;
}
.toolbar-actions {
  display: flex;
  gap: 12px;
  flex-shrink: 0;
}
.toolbar-actions .ant-btn {
  height: 36px;
  font-size: 13px;
  box-shadow: none;
}
.orders-content {
  width: 100%;
  margin: 0 auto;
  padding: 24px;
}
.feedback-alert {
  margin-bottom: 18px;
}
.orders-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
}
h1 {
  font-family: var(--font-heading);
  font-size: 24px;
  line-height: 34px;
  font-weight: 650;
}
.orders-heading p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.orders-heading > span {
  flex-shrink: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.order-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 24px 0 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--color-border-soft);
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
.skip-link {
  position: fixed;
  top: -100px;
  left: 16px;
  z-index: 100;
  padding: 8px 16px;
  background: var(--color-surface);
}
.skip-link:focus {
  top: 8px;
}
@media (max-width: 767px) {
  .orders-layout {
    display: flex;
    flex-direction: column;
  }
  .mobile-brand {
    display: block;
    padding: 16px 20px 12px;
    background: var(--color-surface);
  }
  .mobile-brand a {
    color: var(--color-text);
    text-decoration: none;
  }
  .toolbar-inner {
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
  }
  .orders-search {
    max-width: none;
    flex-basis: 100%;
  }
  .toolbar-actions {
    width: 100%;
    justify-content: flex-end;
    gap: 8px;
  }
  .orders-content {
    padding: 20px 16px;
  }
  .orders-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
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
