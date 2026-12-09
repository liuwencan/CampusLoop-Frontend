<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Alert, Button, Empty, Input, Pagination, Select, Skeleton, Tag } from 'ant-design-vue'
import {
  PlusCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketActionDialog from '@/modules/market/components/MarketActionDialog.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import ProductCard from '@/modules/market/components/ProductCard.vue'
import {
  CONDITION_OPTIONS,
  MARKET_PAGE_SIZE,
  MARKET_VIEW_LABELS,
  PRICE_SORT_OPTIONS,
} from '@/modules/market/constants/market'
import { DEMO_PRODUCTS } from '@/modules/market/data/demo-products'
import { useMarketCatalog } from '@/modules/market/composables/useMarketCatalog'
import type { MarketProduct } from '@/modules/market/types/market.types'

const {
  keyword,
  category,
  condition,
  sort,
  view,
  page,
  favoriteIds,
  visibleProducts,
  totalPages,
  resetFilters,
  submitSearch,
  switchView,
  toggleFavorite,
  previewProduct,
  categories,
  loading,
  failure,
  totalCount,
  loadLive,
  loadNextPage,
} = useMarketCatalog(DEMO_PRODUCTS, { live: true })
const activeDialog = ref<'orders' | 'rules' | null>(null)
const route = useRoute()
const router = useRouter()
const feedSentinel = ref<HTMLElement | null>(null)
let feedObserver: IntersectionObserver | undefined
function openProduct(product: MarketProduct): void {
  previewProduct(product)
  void router.push({ name: ROUTE_NAMES.itemDetail, params: { id: product.id } })
}
function navigateMarket(view: 'market' | 'favorites' | 'history'): void {
  const name =
    view === 'favorites'
      ? ROUTE_NAMES.favorites
      : view === 'history'
        ? ROUTE_NAMES.history
        : ROUTE_NAMES.market
  void router.push({ name })
}
watch(
  () => [route.query.view, route.query.keyword],
  () => {
    const nextView = route.query.view
    if (nextView === 'history') {
      void router.replace({
        name: ROUTE_NAMES.history,
        query: typeof route.query.keyword === 'string' ? { keyword: route.query.keyword } : {},
      })
      return
    }
    if (nextView === 'favorites') {
      void router.replace({ name: ROUTE_NAMES.favorites })
      return
    }
    switchView('market')
    if (typeof route.query.keyword === 'string') {
      keyword.value = route.query.keyword
      submitSearch()
    }
  },
  { immediate: true },
)
const emptyDescription = computed(() =>
  view.value === 'favorites'
    ? '点击商品右上角的爱心，将喜欢的好物收藏在这里。'
    : view.value === 'history'
      ? '打开商品详情后，就能在这里找到刚刚看过的好物。'
      : '试试切换价格排序或分类，发现更多校园好物。',
)
onMounted(() => {
  feedObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadNextPage()
    },
    { rootMargin: '480px 0px' },
  )
  if (feedSentinel.value) feedObserver.observe(feedSentinel.value)
})
watch(
  feedSentinel,
  (element, previous) => {
    if (previous) feedObserver?.unobserve(previous)
    if (element) feedObserver?.observe(element)
  },
  { flush: 'post' },
)
onBeforeUnmount(() => feedObserver?.disconnect())
</script>

<template>
  <div class="market-layout">
    <a class="skip-link" href="#market-content">跳到商品列表</a>
    <MarketSidebar
      :view="view"
      :active-category="category"
      @navigate="navigateMarket"
      @category="category = $event"
      @action="activeDialog = $event"
    >
      <template #search>
        <div class="market-search-control">
          <Input
            v-model:value="keyword"
            class="market-search"
            placeholder="搜索教材、数码、自行车或校内面交地点…"
            aria-label="搜索商品或校内面交地点"
            allow-clear
            @press-enter="submitSearch"
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
          <Button
            class="market-search-button"
            type="primary"
            aria-label="搜索"
            title="搜索"
            @click="submitSearch"
            ><SearchOutlined
          /></Button>
        </div>
      </template>
      <template #actions>
        <RouterLink :to="{ name: ROUTE_NAMES.publish }"
          ><Button type="primary"><PlusCircleOutlined /><span>发布闲置</span></Button></RouterLink
        >
        <MarketUserMenu />
      </template>
    </MarketSidebar>

    <main id="market-content" class="market-content" tabindex="-1">
      <section class="market-intro" aria-label="商品概览">
        <div class="heading-row">
          <h1>{{ MARKET_VIEW_LABELS[view] }}</h1>
          <Tag class="demo-tag">后端实时数据</Tag>
        </div>
        <span class="result-count" role="status">共 {{ totalCount }} 件商品</span>
      </section>

      <section class="filter-bar" aria-label="商品筛选">
        <div class="category-filter">
          <span class="filter-label">分类</span>
          <Select
            v-model:value="category"
            class="category-select"
            :options="[
              { value: 'all', label: '全部分类' },
              ...categories
                .filter((item) => item.enabled)
                .map((item) => ({ value: item.id, label: item.name })),
            ]"
            aria-label="商品分类"
          />
        </div>
        <div class="price-filter">
          <span class="filter-label">价格区间</span
          ><Select
            v-model:value="sort"
            class="price-sort-select"
            :options="PRICE_SORT_OPTIONS"
            aria-label="价格排序"
          />
        </div>
        <div class="condition-filter">
          <span class="filter-label">成色</span
          ><Select v-model:value="condition" :options="CONDITION_OPTIONS" aria-label="商品成色" />
        </div>
        <Button type="text" class="reset-button" @click="resetFilters"
          ><ReloadOutlined />重置</Button
        >
      </section>
      <Alert
        v-if="failure"
        class="market-error"
        type="error"
        show-icon
        :message="failure"
        closable
        @close="loadLive"
      />
      <section
        v-if="loading && !visibleProducts.length"
        class="loading-grid"
        aria-label="正在加载商品"
      >
        <div v-for="index in 8" :key="index" class="loading-card"><Skeleton active /></div>
      </section>
      <section v-else-if="visibleProducts.length" class="product-grid" aria-label="商品列表">
        <ProductCard
          v-for="product in visibleProducts"
          :key="product.id"
          :product="product"
          :favorite="favoriteIds.includes(product.id)"
          @favorite="toggleFavorite"
          @preview="openProduct"
        />
      </section>
      <div
        v-if="view === 'market' && visibleProducts.length"
        ref="feedSentinel"
        class="feed-sentinel"
        aria-hidden="true"
      ></div>
      <div
        v-if="view === 'market' && loading && visibleProducts.length"
        class="feed-status"
        role="status"
      >
        正在加载更多商品…
      </div>
      <div
        v-if="view === 'market' && failure && visibleProducts.length"
        class="feed-status feed-error"
        role="alert"
      >
        <span>加载下一页失败</span><Button size="small" @click="loadLive">重试</Button>
      </div>
      <section v-if="!loading && !visibleProducts.length && failure" class="empty-panel">
        <Empty description="商品暂时无法加载"
          ><p>请检查后端服务后重试。</p>
          <Button type="primary" @click="loadLive"><ReloadOutlined />重新加载</Button></Empty
        >
      </section>
      <section v-if="!loading && !visibleProducts.length && !failure" class="empty-panel">
        <Empty :image="Empty.PRESENTED_IMAGE_SIMPLE" description="暂无符合条件的商品"
          ><p>{{ failure ? '接口暂时不可用，请稍后重试。' : emptyDescription }}</p>
          <Button class="empty-reset" @click="resetFilters">清除筛选</Button
          ><Button v-if="view !== 'market'" type="primary" @click="switchView('market')"
            >去市场逛逛</Button
          ></Empty
        >
      </section>

      <footer v-if="view !== 'market'" class="catalog-footer">
        <span>第 {{ page }} 页 · 共 {{ totalPages }} 页</span
        ><Pagination
          v-model:current="page"
          :total="totalCount"
          :page-size="MARKET_PAGE_SIZE"
          :show-size-changer="false"
          :hide-on-single-page="false"
          :show-less-items="true"
        />
      </footer>
      <p class="demo-note"><SafetyCertificateOutlined /> 商品、价格与库存来自 CampusLoop 后端。</p>
    </main>

    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
  </div>
</template>

<style scoped>
.market-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.market-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.market-toolbar {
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
  padding: 14px 24px;
}
.market-search {
  max-width: 580px;
  min-height: 40px;
  border-radius: 24px;
  background: var(--color-surface-low);
  padding-inline: 15px;
}
.market-search :deep(.ant-input) {
  background: transparent;
  font-size: 13px;
}
.market-search :deep(.ant-input-prefix) {
  margin-right: 10px;
  color: var(--color-text-secondary);
}
.toolbar-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 12px;
}
.toolbar-actions .ant-btn {
  height: 38px;
  padding-inline: 16px;
  font-size: 13px;
  box-shadow: none;
}
.toolbar-actions a .ant-btn {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.market-content {
  width: 100%;
  margin: 0 auto;
  padding: 24px 24px 18px;
}
.heading-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.market-intro h1 {
  font-size: 24px;
  font-weight: 650;
  line-height: 34px;
  letter-spacing: -0.5px;
}
.demo-tag {
  margin: 0;
  background: var(--color-surface-low);
  border-color: var(--color-border-soft);
  color: var(--color-text-secondary);
  font-size: 11px;
}
.intro-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.result-count {
  flex-shrink: 0;
  font-size: 12px;
}
.category-filter {
  display: flex;
  align-items: center;
  gap: 9px;
}
.category-select {
  width: 150px;
}
.category-select :deep(.ant-select-selector) {
  min-height: 34px;
  height: 34px;
  background: var(--color-surface-low);
  border-radius: 9px;
  font-size: 12px;
}
.category-select :deep(.ant-select-selection-item) {
  line-height: 32px;
}
.filter-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 24px;
  padding: 12px 16px;
  min-height: 60px;
  border: 1px solid var(--color-border-soft);
  border-radius: 15px;
  background: var(--color-surface);
}
.price-filter,
.condition-filter {
  display: flex;
  align-items: center;
  gap: 9px;
}
.filter-label {
  white-space: nowrap;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.filter-bar :deep(.ant-select-selector) {
  min-height: 34px;
  height: 34px;
  background: var(--color-surface-low);
  border-radius: 9px;
  font-size: 12px;
}
.filter-bar :deep(.ant-select-selection-item) {
  line-height: 32px;
}
.condition-filter .ant-select {
  width: 100px;
}
.price-sort-select {
  width: 142px;
}
.reset-button {
  height: 32px;
  padding-inline: 4px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.product-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}
.catalog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 30px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.catalog-footer :deep(.ant-pagination-item),
.catalog-footer :deep(.ant-pagination-prev),
.catalog-footer :deep(.ant-pagination-next) {
  border-radius: 9px;
  background: var(--color-surface);
}
.catalog-footer :deep(.ant-pagination-item-active) {
  background: var(--color-primary);
  border-color: var(--color-primary);
}
.catalog-footer :deep(.ant-pagination-item-active a) {
  color: var(--color-surface);
}
.demo-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 24px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.market-error {
  margin-bottom: 18px;
}
.loading-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}
.loading-card {
  min-height: 330px;
  padding: 12px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.loading-card :deep(.ant-skeleton-paragraph) {
  margin-top: 18px;
}
.empty-panel {
  display: grid;
  place-items: center;
  min-height: 360px;
  padding: 32px 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.empty-panel p {
  color: var(--color-text-secondary);
  margin-bottom: 20px;
  font-size: 13px;
}
.empty-reset {
  margin-right: 8px;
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
@media (min-width: 1600px) {
  .market-content {
    padding-top: 24px;
  }
  .product-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 16px;
  }
  .loading-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 16px;
  }
}
@media (min-width: 1200px) and (max-width: 1599px) {
  .product-grid,
  .loading-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 16px;
  }
}
@media (min-width: 768px) and (max-width: 1150px) {
  .market-layout {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  .market-content {
    padding: 24px 20px 18px;
  }
  .toolbar-inner {
    padding-inline: 20px;
    gap: 16px;
  }
  .product-grid {
    gap: 16px;
  }
  .filter-bar {
    gap: 12px;
  }
  .filter-bar {
    padding: 12px;
  }
  .toolbar-actions {
    gap: 8px;
  }
  .toolbar-actions .ant-btn {
    padding-inline: 12px;
  }
}
@media (min-width: 768px) and (max-width: 1000px) {
  .product-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .intro-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
  .reset-button {
    margin-left: auto;
  }
}
@media (max-width: 767px) {
  .market-layout {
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
  .market-search {
    max-width: none;
    flex-basis: 100%;
  }
  .toolbar-actions {
    justify-content: flex-end;
    width: 100%;
  }
  .toolbar-actions .ant-btn {
    height: 34px;
  }
  .market-content {
    padding: 22px 16px 20px;
  }
  .market-intro h1 {
    font-size: 22px;
  }
  .intro-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }
  .category-select {
    width: 150px;
  }
  .filter-bar {
    padding: 12px;
    gap: 12px;
    margin-bottom: 18px;
  }
  .reset-button {
    margin-left: auto;
  }
  .product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .catalog-footer {
    flex-wrap: wrap;
    margin-top: 24px;
  }
  .demo-note {
    text-align: center;
    font-size: 10px;
  }
}

/* Ecommerce catalog layout */
.market-layout {
  display: block;
  min-height: 100dvh;
  background: #f6f8fa;
}
.market-content {
  width: min(1600px, calc(100% - 48px));
  max-width: none;
  margin: 0 auto;
  padding: 16px 0 28px;
}
.market-search-control {
  position: relative;
  width: 100%;
}
.market-search {
  width: 100%;
  max-width: none;
  min-height: 40px;
  border-radius: 22px;
  background: var(--color-surface-low);
  border-color: transparent;
  padding-inline: 14px;
  padding-right: 48px;
}
.market-search-button {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border-radius: 18px;
  box-shadow: none;
}
.market-search:hover,
.market-search:focus-within {
  border-color: var(--color-primary-border);
}
.market-search :deep(.ant-input) {
  background: transparent;
  font-size: 12px;
}
.market-search :deep(.ant-input-prefix) {
  margin-right: 9px;
  color: var(--color-text-secondary);
}
.market-intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 0 10px;
}
.market-intro h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 650;
  line-height: 26px;
}
.heading-row {
  gap: 9px;
}
.demo-tag {
  padding: 1px 7px;
  line-height: 18px;
}
.result-count {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.filter-bar {
  min-height: 54px;
  margin-bottom: 16px;
  padding: 9px 12px;
  border: 1px solid var(--color-border-soft);
  border-radius: 10px;
  background: var(--color-surface);
  gap: 13px;
}
.filter-label {
  font-size: 11px;
}
.category-select {
  width: 130px;
}
.filter-bar :deep(.ant-select-selector) {
  background: var(--color-surface-low);
  border-radius: 7px;
}
.filter-bar :deep(.ant-select-selector) {
  min-height: 32px;
  height: 32px;
  font-size: 11px;
}
.filter-bar :deep(.ant-select-selection-item) {
  line-height: 30px;
}
.condition-filter .ant-select {
  width: 94px;
}
.reset-button {
  font-size: 11px;
}
.product-grid,
.loading-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
.catalog-footer {
  margin-top: 22px;
}
.demo-note {
  margin-top: 18px;
}
.feed-sentinel {
  height: 1px;
  margin-top: 1px;
}
.feed-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 36px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.feed-error {
  color: var(--color-error);
}
@media (max-width: 900px) {
  .product-grid,
  .loading-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .market-content {
    width: min(100% - 32px, 1200px);
    padding-top: 12px;
  }
  .filter-bar {
    align-items: flex-start;
    gap: 9px 12px;
  }
  .category-filter,
  .price-filter,
  .condition-filter {
    flex-wrap: wrap;
  }
  .reset-button {
    margin-left: auto;
  }
  .product-grid,
  .loading-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}
@media (min-width: 1000px) {
  .product-grid,
  .loading-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 14px;
  }
}
</style>
