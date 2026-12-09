<script setup lang="ts">
import { computed, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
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
  PlusCircleOutlined,
  SafetyCertificateOutlined,
  SwapOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketActionDialog from '@/modules/market/components/MarketActionDialog.vue'
import ItemImageGallery from '@/modules/market/components/ItemImageGallery.vue'
import ItemPurchaseDialog from '@/modules/market/components/ItemPurchaseDialog.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { useItemDetail } from '@/modules/market/composables/useItemDetail'
import type { MarketView } from '@/modules/market/types/market.types'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const id = computed(() => String(route.params.id ?? ''))
const demo = computed(() => route.name === ROUTE_NAMES.demoItemDetail)
const activeDialog = ref<'orders' | 'rules' | null>(null)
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
} = useItemDetail(id, demo)
const accountTarget = computed(() => ({
  name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login,
  query: auth.isAuthenticated ? {} : { redirect: route.fullPath },
}))
const canRequestPurchase = computed(
  () => item.value?.onSale && item.value.approved && !createdOrder.value,
)
function navigateMarket(view: MarketView): void {
  void router.push({ name: ROUTE_NAMES.market, query: view === 'market' ? {} : { view } })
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
onBeforeRouteLeave(() => !submitting.value)
onBeforeRouteUpdate(() => !submitting.value)
</script>

<template>
  <div class="detail-layout">
    <a class="skip-link" href="#detail-content">跳到商品详情</a>
    <div class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar view="market" @navigate="navigateMarket" @action="activeDialog = $event" />
    <div class="detail-workspace">
      <header class="detail-toolbar">
        <div class="toolbar-inner">
          <div class="toolbar-context">
            <RouterLink :to="{ name: ROUTE_NAMES.market }"
              ><Button type="text" class="back-button"
                ><ArrowLeftOutlined />返回市场</Button
              ></RouterLink
            >
            <Breadcrumb class="detail-breadcrumb"
              ><BreadcrumbItem
                ><RouterLink :to="{ name: ROUTE_NAMES.market }"
                  >市场首页</RouterLink
                ></BreadcrumbItem
              ><BreadcrumbItem>{{ item?.categoryLabel || '商品详情' }}</BreadcrumbItem
              ><BreadcrumbItem v-if="item"
                ><span :title="item.title">{{ item.title }}</span></BreadcrumbItem
              ></Breadcrumb
            >
          </div>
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
        <div v-if="loading" class="loading-panel" role="status" aria-label="正在加载商品详情">
          <Skeleton active :paragraph="{ rows: 10 }" />
        </div>
        <Result
          v-else-if="notFound"
          status="404"
          title="商品不存在或已下架"
          sub-title="这件商品暂时无法查看，去市场看看其他好物吧。"
          ><template #extra
            ><Button type="primary" @click="navigateMarket('market')">返回市场</Button></template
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
                }}</Tag><Tag v-if="item.approved" color="processing">审核通过</Tag
                ><Tag>{{ item.categoryLabel }}</Tag>
              </div>
              <div>
                <h1 id="item-title">{{ item.title }}</h1>
                <div class="price-row">
                  <strong>¥{{ item.price.toFixed(2) }}</strong
                  ><Tag>{{ item.condition }}</Tag>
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
                  <dt><EyeOutlined />联系方式</dt>
                  <dd>
                    {{
                      item.contactVisibility === 'PARTICIPANTS' ? '仅交易双方可见' : '下单后可见'
                    }}
                  </dd>
                </div>
                <div>
                  <dt><ClockCircleOutlined />发布时间</dt>
                  <dd class="published-time">{{ item.publishedAt || '暂未提供' }}</dd>
                </div>
              </dl>
              <div class="seller-card">
                <Avatar :size="40" class="seller-avatar">{{ item.demo ? '林' : '卖' }}</Avatar>
                <div class="seller-summary">
                  <strong>{{ item.sellerName }}</strong>
                  <p v-if="item.sellerVerified">
                    <SafetyCertificateOutlined />校园身份已认证<span>·</span>实名已认证
                  </p>
                  <p v-else class="seller-unverified">卖家认证信息暂未提供</p>
                </div>
              </div>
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
                    createdOrder ? '查看下单结果' : !canRequestPurchase ? '暂不可购买' : '立即购买'
                  }}</Button
                >
              </div>
            </section>
          </div>
          <section class="description-card" aria-labelledby="description-title">
            <h2 id="description-title">商品描述</h2>
            <p>{{ item.description || '卖家暂未填写商品描述。' }}</p>
          </section>
          <ItemPurchaseDialog
            :open="purchaseOpen"
            :item="item"
            :location="location"
            :submitting="submitting"
            :failure="actionError"
            :order="createdOrder"
            :blocked="purchaseBlock"
            @update:location="location = $event"
            @close="purchaseOpen = false"
            @submit="submitOrder"
          />
        </template>
      </main>
    </div>
    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
  </div>
</template>

<style scoped>
.detail-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.detail-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.detail-toolbar {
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
.toolbar-context {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.back-button {
  background: var(--color-surface-low);
  font-size: 13px;
}
.toolbar-context > a {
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
  align-items: start;
  gap: 32px;
}
.detail-card,
.description-card {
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
.item-tags .ant-tag:not(.ant-tag-success):not(.ant-tag-processing),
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
  background: var(--color-surface-low);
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
.seller-summary {
  min-width: 0;
}
.seller-summary > strong {
  display: block;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.seller-summary p {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 5px;
  color: var(--color-primary);
  font-size: 11px;
}
.seller-summary .seller-unverified {
  color: var(--color-text-secondary);
}
.seller-summary p > span {
  margin-inline: 3px;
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
.description-card {
  margin-top: 24px;
  padding: 24px;
}
h2 {
  margin-bottom: 14px;
  font-size: 18px;
  font-weight: 600;
}
.description-card p {
  max-width: 68ch;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 14px;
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
  .detail-layout {
    grid-template-columns: 200px minmax(0, 1fr);
  }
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
@media (max-width: 767px) {
  .detail-layout {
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
  .detail-card,
  .description-card {
    padding: 20px;
  }
  h1 {
    font-size: 19px;
  }
}
</style>
