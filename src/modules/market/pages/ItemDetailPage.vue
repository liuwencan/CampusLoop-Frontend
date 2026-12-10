<script setup lang="ts">
import { computed } from 'vue'
import {
  RouterLink,
  onBeforeRouteLeave,
  onBeforeRouteUpdate,
  useRoute,
  useRouter,
} from 'vue-router'
import {
  Alert,
  Avatar,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Result,
  Skeleton,
  Tag,
} from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  HeartFilled,
  HeartOutlined,
  MessageOutlined,
  PlusCircleOutlined,
  SwapOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import { useChatStore } from '@/modules/messages'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import ItemImageGallery from '@/modules/market/components/ItemImageGallery.vue'
import ItemPurchaseDialog from '@/modules/market/components/ItemPurchaseDialog.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { useItemDetail } from '@/modules/market/composables/useItemDetail'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const chat = useChatStore()
const id = computed(() => String(route.params.id ?? ''))
const demo = computed(() => route.name === ROUTE_NAMES.demoItemDetail)
const {
  item,
  loading,
  failure,
  notFound,
  isFavorite,
  favoriteLoading,
  favoriteReady,
  actionError,
  purchaseOpen,
  location,
  submitting,
  createdOrder,
  purchaseBlock,
  load,
  toggleFavorite,
  openPurchase,
  submitOrder,
  retryPayment,
  paymentState,
  paymentLoading,
  checkingPayment,
  paymentError,
  refreshPayment,
} = useItemDetail(id, demo)
const accountTarget = computed(() => ({
  name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login,
  query: auth.isAuthenticated ? {} : { redirect: route.fullPath },
}))
const canRequestPurchase = computed(
  () => item.value?.onSale && item.value.approved && !createdOrder.value,
)
const isOwnItem = computed(
  () => !!item.value && !item.value.demo && auth.user?.id === item.value.sellerId,
)
const sellerTarget = computed(() => {
  if (!item.value || item.value.demo) return null
  return isOwnItem.value
    ? { name: ROUTE_NAMES.account }
    : { name: ROUTE_NAMES.sellerProfile, params: { sellerId: item.value.sellerId } }
})
async function contactSeller(): Promise<void> {
  if (!item.value || item.value.demo || isOwnItem.value || chat.opening) return
  if (!auth.isAuthenticated) {
    await router.push(accountTarget.value)
    return
  }
  const conversationId = await chat.openItem(item.value.id)
  if (conversationId) await router.push({ name: ROUTE_NAMES.messages, params: { conversationId } })
}
function navigateMarket(): void {
  void router.push({ name: ROUTE_NAMES.market })
}
function buy(): void {
  if (createdOrder.value) {
    purchaseOpen.value = true
    return
  }
  if (!item.value?.demo && !auth.isAuthenticated) {
    void router.push(accountTarget.value)
    return
  }
  openPurchase()
}
function favorite(): void {
  if (!item.value?.demo && !auth.isAuthenticated) {
    void router.push(accountTarget.value)
    return
  }
  void toggleFavorite()
}
onBeforeRouteLeave(() => !submitting.value && !paymentLoading.value)
onBeforeRouteUpdate(() => !submitting.value && !paymentLoading.value)
</script>

<template>
  <div class="detail-layout">
    <a class="skip-link" href="#detail-content">跳到商品详情</a>
    <div class="detail-workspace">
      <header class="detail-toolbar">
        <div class="toolbar-inner">
          <RouterLink
            class="brand-link"
            :to="{ name: ROUTE_NAMES.market }"
            aria-label="CampusLoop 市场首页"
          >
            <BrandMark compact hide-tagline />
          </RouterLink>
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }"
              ><Button type="primary"
                ><PlusCircleOutlined /><span>发布闲置</span></Button
              ></RouterLink
            ><MarketUserMenu />
          </div>
        </div>
      </header>
      <main id="detail-content" class="detail-content" tabindex="-1">
        <nav class="detail-navigation" aria-label="商品详情导航">
          <RouterLink :to="{ name: ROUTE_NAMES.market }"
            ><Button type="text" class="back-button"
              ><ArrowLeftOutlined />返回市场</Button
            ></RouterLink
          >
          <Breadcrumb class="detail-breadcrumb"
            ><BreadcrumbItem
              ><RouterLink :to="{ name: ROUTE_NAMES.market }">市场首页</RouterLink></BreadcrumbItem
            ><BreadcrumbItem>{{ item?.categoryLabel || '商品详情' }}</BreadcrumbItem
            ><BreadcrumbItem v-if="item"
              ><span :title="item.title">{{ item.title }}</span></BreadcrumbItem
            ></Breadcrumb
          >
        </nav>
        <div v-if="loading" class="loading-panel" role="status" aria-label="正在加载商品详情">
          <Skeleton active :paragraph="{ rows: 10 }" />
        </div>
        <Result
          v-else-if="notFound"
          status="404"
          title="商品不存在或已下架"
          sub-title="这件商品暂时无法查看，去市场看看其他好物吧。"
          ><template #extra
            ><Button type="primary" @click="navigateMarket">返回市场</Button></template
          ></Result
        >
        <Result v-else-if="failure" status="error" title="商品加载失败" :sub-title="failure"
          ><template #extra
            ><Button type="primary" @click="load">重新加载</Button></template
          ></Result
        >
        <template v-else-if="item">
          <Alert
            v-if="item.demo"
            class="demo-notice"
            type="info"
            show-icon
            message="示例商品 · 收藏仅在本次浏览保留，下单可预览。"
          />
          <div class="detail-grid">
            <ItemImageGallery :images="item.images" :title="item.title" />
            <section class="detail-card" aria-labelledby="item-title">
              <div class="item-tags">
                <Tag :color="item.onSale ? 'success' : 'default'">{{
                  item.onSale ? '在售' : '已下架 / 已售出'
                }}</Tag><Tag>{{ item.categoryLabel }}</Tag>
              </div>
              <div>
                <h1 id="item-title">{{ item.title }}</h1>
                <div class="price-row">
                  <strong>¥{{ item.price.toFixed(2) }}</strong
                  ><Tag>{{ item.condition }}</Tag>
                </div>
                <div v-if="!item.demo" class="item-stats" aria-label="商品浏览与收藏统计">
                  <span><EyeOutlined />浏览 {{ item.viewCount ?? '—' }}</span>
                  <span><HeartOutlined />收藏 {{ item.favoriteCount ?? '—' }}</span>
                </div>
              </div>
              <dl class="item-metadata">
                <div>
                  <dt><EnvironmentOutlined />面交地点</dt>
                  <dd>{{ item.location || '待与卖家约定' }}</dd>
                </div>
                <div>
                  <dt><SwapOutlined />交易方式</dt>
                  <dd>仅支持校内面交</dd>
                </div>
                <div>
                  <dt><ClockCircleOutlined />发布时间</dt>
                  <dd class="published-time">{{ item.publishedAt || '暂未提供' }}</dd>
                </div>
                <div class="item-description">
                  <dt>商品描述</dt>
                  <dd>{{ item.description || '卖家暂未填写商品描述。' }}</dd>
                </div>
              </dl>
              <div class="seller-card">
                <component
                  :is="sellerTarget ? RouterLink : 'div'"
                  v-bind="
                    sellerTarget
                      ? { to: sellerTarget, 'aria-label': `查看${item.sellerName}的主页` }
                      : {}
                  "
                  class="seller-profile-link"
                >
                  <Avatar
                    :key="`${item.sellerId}-${item.sellerAvatarUrl}`"
                    :size="40"
                    :src="item.sellerAvatarUrl || undefined"
                    :alt="`${item.sellerName}的头像`"
                    class="seller-avatar"
                    >{{ Array.from(item.sellerName)[0] || '卖' }}</Avatar
                  >
                  <div class="seller-summary">
                    <strong>{{ item.sellerName }}</strong>
                  </div>
                </component>
                <Button
                  class="seller-chat-button"
                  :disabled="isOwnItem || item.demo || !item.onSale"
                  :loading="chat.opening"
                  :title="
                    item.demo
                      ? '示例商品无法发起真实咨询'
                      : isOwnItem
                        ? '不能与自己发起聊天'
                        : '与卖家聊一聊'
                  "
                  @click="contactSeller"
                  ><MessageOutlined />聊一聊</Button
                >
              </div>
              <Alert v-if="chat.actionError" type="error" show-icon :message="chat.actionError" />
              <Alert
                v-if="actionError && !purchaseOpen"
                type="error"
                show-icon
                :message="actionError"
              />
              <p v-if="purchaseBlock && auth.isAuthenticated" class="purchase-hint">
                {{ purchaseBlock
                }}<RouterLink
                  v-if="auth.user?.id !== item.sellerId"
                  :to="{ name: ROUTE_NAMES.account }"
                  >查看账号</RouterLink
                >
              </p>
              <div class="item-actions">
                <Button
                  :class="{ favorited: isFavorite }"
                  :loading="favoriteLoading"
                  :aria-pressed="isFavorite"
                  @click="favorite"
                  ><HeartFilled v-if="isFavorite" /><HeartOutlined v-else />{{
                    isFavorite
                      ? '已收藏'
                      : !item.demo && auth.isAuthenticated && !favoriteReady
                        ? '重试收藏状态'
                        : '收藏'
                  }}</Button
                ><Button
                  type="primary"
                  :disabled="
                    !createdOrder &&
                    (!canRequestPurchase || (!!purchaseBlock && auth.isAuthenticated))
                  "
                  @click="buy"
                  >{{
                    createdOrder
                      ? '查看订单与支付'
                      : !canRequestPurchase
                        ? '暂不可购买'
                        : '立即购买'
                  }}</Button
                >
              </div>
            </section>
          </div>
          <ItemPurchaseDialog
            :open="purchaseOpen"
            :item="item"
            :location="location"
            :submitting="submitting"
            :failure="actionError"
            :order="createdOrder"
            :payment-state="paymentState"
            :payment-loading="paymentLoading"
            :checking-payment="checkingPayment"
            :payment-error="paymentError"
            :blocked="purchaseBlock"
            @update:location="location = $event"
            @close="purchaseOpen = false"
            @submit="submitOrder"
            @pay="retryPayment"
            @check-payment="refreshPayment"
          />
        </template>
      </main>
    </div>
  </div>
</template>

<style scoped>
.detail-layout {
  min-height: 100dvh;
}
.detail-workspace {
  min-width: 0;
}
.detail-toolbar {
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.toolbar-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 24px;
  max-width: 1600px;
  min-height: 72px;
  margin: 0 auto;
  padding: 12px 24px;
}
.brand-link {
  color: var(--color-text);
  text-decoration: none;
}
.detail-navigation {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  margin-bottom: 20px;
}
.back-button {
  background: var(--color-surface-low);
  font-size: 13px;
}
.detail-navigation > a {
  flex-shrink: 0;
}
.detail-breadcrumb {
  min-width: 0;
  font-size: 12px;
}
.detail-breadcrumb :deep(ol) {
  flex-wrap: nowrap;
}
.detail-breadcrumb :deep(li:last-child) {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.toolbar-actions a:last-child .ant-btn {
  max-width: 170px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.detail-content {
  width: 100%;
  max-width: 1600px;
  margin: 0 auto;
  padding: 24px;
}
.demo-notice {
  margin-bottom: 20px;
  font-size: 12px;
}
.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(320px, 5fr);
  align-items: stretch;
  gap: 32px;
}
.detail-card {
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.detail-card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 24px;
}
.item-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.item-tags .ant-tag,
.price-row .ant-tag {
  margin: 0;
  border: 0;
  border-radius: 20px;
  font-size: 11px;
}
.item-tags .ant-tag:not(.ant-tag-success),
.price-row .ant-tag {
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
}
h1 {
  margin-bottom: 8px;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.price-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px;
}
.price-row > strong {
  color: var(--color-primary);
  font: 600 36px/44px var(--font-mono);
  letter-spacing: -0.5px;
}
.item-metadata {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 18px 16px;
  border-radius: 12px;
  background: var(--color-surface);
}
.item-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-top: 10px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.item-stats > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.item-metadata > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
dt {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 6px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
dd {
  margin: 0;
  text-align: right;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.published-time {
  font-family: var(--font-mono);
  font-size: 12px;
}
.seller-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--color-feature-border);
  border-radius: 12px;
}
.seller-avatar {
  flex-shrink: 0;
  background: var(--color-primary-surface);
  color: var(--color-primary);
  font-weight: 600;
}
.seller-profile-link {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  min-width: 0;
  color: var(--color-text);
  text-decoration: none;
  border-radius: 8px;
}
a.seller-profile-link:hover,
a.seller-profile-link:focus-visible {
  color: var(--color-primary);
}
a.seller-profile-link:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 4px;
}
.seller-summary {
  flex: 1;
  min-width: 0;
}
.seller-chat-button {
  flex-shrink: 0;
  box-shadow: none;
  font-size: 13px;
}
.seller-summary > strong {
  display: block;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.item-actions {
  display: flex;
  gap: 12px;
}
.item-actions .ant-btn {
  height: 36px;
  box-shadow: none;
  font-size: 13px;
}
.item-actions .ant-btn-primary {
  flex: 1;
}
.item-actions .favorited {
  color: var(--color-error);
}
.purchase-hint {
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.8;
}
.purchase-hint a {
  margin-left: 8px;
}
.item-metadata > .item-description {
  flex-direction: column;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border-soft);
}
.item-description dt {
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
}
.item-description dd {
  text-align: left;
  white-space: pre-wrap;
  line-height: 1.8;
}
.loading-panel {
  padding: 24px;
  background: var(--color-surface);
  border-radius: 16px;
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
@media (max-width: 1150px) {
  .detail-breadcrumb {
    display: none;
  }
  .detail-grid {
    gap: 20px;
    grid-template-columns: minmax(0, 1.2fr) minmax(290px, 1fr);
  }
  .detail-card {
    padding: 20px;
    gap: 18px;
  }
  .price-row > strong {
    font-size: 30px;
  }
}
@media (min-width: 768px) and (max-width: 950px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (min-width: 951px) {
  .item-actions {
    margin-top: auto;
  }
}
@media (max-width: 767px) {
  .toolbar-inner {
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 12px 16px;
    gap: 12px;
  }
  .toolbar-actions {
    gap: 8px;
  }
  .toolbar-actions .ant-btn {
    padding-inline: 10px;
    font-size: 12px;
  }
  .toolbar-actions a:last-child .ant-btn {
    max-width: 130px;
  }
  .detail-content {
    padding: 20px 16px;
  }
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
  .detail-card {
    padding: 20px;
  }
  h1 {
    font-size: 19px;
  }
}
</style>
