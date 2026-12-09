<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  Button,
  Empty,
  Input,
  Modal,
  Result,
  Skeleton,
} from 'ant-design-vue'
import {
  InboxOutlined,
  PlusCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketActionDialog from '@/modules/market/components/MarketActionDialog.vue'
import MyListingCard from '@/modules/market/components/MyListingCard.vue'
import { LISTING_FILTERS } from '@/modules/market/constants/listings'
import { useMyListings } from '@/modules/market/composables/useMyListings'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import type { MarketView } from '@/modules/market/types/market.types'

defineProps<{ embedded?: boolean }>()
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const activeDialog = ref<'orders' | 'rules' | null>(null)
const {
  keyword,
  filter,
  items,
  counts,
  visibleItems,
  loading,
  failure,
  actionError,
  feedback,
  busyIds,
  isDemo,
  load,
  toggleShelf,
  resetFilters,
} = useMyListings()
const accountTarget = computed(() => ({
  name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login,
  query: auth.isAuthenticated ? {} : { redirect: route.fullPath },
}))
function navigateMarket(view: MarketView): void {
  void router.push({ name: ROUTE_NAMES.market, query: view === 'market' ? {} : { view } })
}
function confirmShelf(id: number): void {
  const item = items.value.find((entry) => entry.id === id)
  if (!item || busyIds.value.includes(id)) return
  const takeOff = item.status === 'on-sale'
  Modal.confirm({
    title: takeOff ? '确认下架商品？' : '确认重新上架？',
    content: takeOff
      ? `「${item.title}」下架后将不再显示在市场中。`
      : `「${item.title}」将重新提交人工审核，审核通过后才会在市场展示。`,
    okText: takeOff ? '确认下架' : '提交审核',
    cancelText: '取消',
    onOk: () => toggleShelf(id),
  })
}
</script>

<template>
  <div class="listings-layout" :class="{ embedded }">
    <a v-if="!embedded" class="skip-link" href="#listings-content">跳到我的发布列表</a>
    <div v-if="!embedded" class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar
      v-if="!embedded"
      view="my-listings"
      @navigate="navigateMarket"
      @action="activeDialog = $event"
    />
    <div class="listings-workspace">
      <header v-if="!embedded" class="listings-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="listings-search"
            placeholder="搜索我发布的商品标题或面交地点..."
            aria-label="搜索我发布的商品标题或面交地点"
            allow-clear
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }"
              ><Button type="primary"><PlusCircleOutlined />发布闲置</Button></RouterLink
            >
            <MarketUserMenu />
          </div>
        </div>
      </header>
      <main id="listings-content" class="listings-content" tabindex="-1" :aria-busy="loading">
        <Breadcrumb v-if="!embedded" class="breadcrumb"
          ><BreadcrumbItem><RouterLink :to="accountTarget">个人中心</RouterLink></BreadcrumbItem
          ><BreadcrumbItem>我的发布</BreadcrumbItem></Breadcrumb
        >
        <section class="page-heading" aria-labelledby="listings-title">
          <div>
            <div class="title-line">
              <h1 id="listings-title">{{ embedded ? '好物' : '我的发布' }}</h1>
              <span v-if="!loading && !failure" class="count-badge" role="status"
                >共 {{ items.length }} 件</span
              >
              <span v-if="isDemo" class="preview-badge">示例预览</span>
            </div>
            <p>查看审核进度、编辑商品信息、处理被驳回的商品或切换上下架状态。</p>
          </div>
          <RouterLink :to="{ name: ROUTE_NAMES.publish }"
            ><Button type="primary" class="publish-button"
              ><PlusCircleOutlined />发布新闲置</Button
            ></RouterLink
          >
        </section>
        <nav class="status-filters" aria-label="发布状态筛选">
          <Button
            v-for="tab in LISTING_FILTERS"
            :key="tab.value"
            :type="filter === tab.value ? 'primary' : 'text'"
            :aria-pressed="filter === tab.value"
            @click="filter = tab.value"
          >
            {{ tab.label
            }}<template v-if="!loading && !failure"> ({{ counts[tab.value] }})</template>
          </Button>
        </nav>
        <Alert
          v-if="actionError"
          class="feedback-alert"
          type="error"
          :message="actionError"
          show-icon
          closable
          @close="actionError = ''"
        />
        <Alert
          v-if="feedback"
          class="feedback-alert"
          type="success"
          :message="feedback"
          show-icon
          closable
          @close="feedback = ''"
        />
        <section v-if="loading" class="listings-list" aria-label="正在加载我的发布">
          <div v-for="index in 3" :key="index" class="skeleton-card">
            <Skeleton active :paragraph="{ rows: 2 }" />
          </div>
        </section>
        <section v-else-if="failure" class="empty-panel" role="alert">
          <Result status="warning" title="发布列表加载失败" :sub-title="failure"
            ><template #extra
              ><Button type="primary" @click="load"><ReloadOutlined />重新加载</Button></template
            ></Result
          >
        </section>
        <section v-else-if="visibleItems.length" class="listings-list" aria-label="我发布的商品">
          <MyListingCard
            v-for="item in visibleItems"
            :key="item.id"
            :item="item"
            :demo="isDemo"
            :busy="busyIds.includes(item.id)"
            @toggle-shelf="confirmShelf"
          />
        </section>
        <section v-else class="empty-panel">
          <Empty
            ><template #image
              ><span class="empty-icon"><InboxOutlined /></span
            ></template>
            <template #description
              ><h2>{{ items.length ? '暂无符合条件的发布商品' : '还没有发布过商品' }}</h2>
              <p>发布校内闲置好物，让有需要的同学轻松找到你。</p></template
            >
            <RouterLink :to="{ name: ROUTE_NAMES.publish }"
              ><Button type="primary">立即发布闲置</Button></RouterLink
            >
            <Button v-if="keyword || filter !== 'all'" class="reset-button" @click="resetFilters"
              >清除筛选</Button
            >
          </Empty>
        </section>
        <p v-if="isDemo" class="preview-note">
          当前为示例预览，操作仅用于本页展示。<RouterLink :to="accountTarget"
            >登录查看我的发布</RouterLink
          >
        </p>
      </main>
    </div>
    <MarketActionDialog v-if="!embedded" :action="activeDialog" @close="activeDialog = null" />
  </div>
</template>

<style scoped>
.skip-link {
  position: absolute;
  top: -60px;
  left: 12px;
  z-index: 100;
  padding: 10px 16px;
  background: var(--color-primary);
  color: var(--color-surface);
  border-radius: 8px;
}
.skip-link:focus {
  top: 10px;
}
.listings-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.listings-layout.embedded {
  display: block;
  min-height: 0;
}
.listings-layout.embedded .listings-content {
  padding: 0;
}
.listings-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.listings-toolbar {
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
.listings-search {
  max-width: 580px;
  min-height: 40px;
  padding-inline: 15px;
  border-radius: 24px;
  background: var(--color-surface-low);
}
.listings-search :deep(.ant-input) {
  background: transparent;
  font-size: 14px;
}
.listings-search :deep(.ant-input::placeholder),
.listings-search :deep(.ant-input-prefix) {
  color: var(--color-text-secondary);
}
.listings-search :deep(.ant-input-prefix) {
  margin-right: 10px;
}
.toolbar-actions {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}
.toolbar-actions .ant-btn {
  height: 36px;
  box-shadow: none;
}
.listings-content {
  width: 100%;
  margin: 0 auto;
  padding: 24px;
}
.breadcrumb {
  margin-bottom: 4px;
  font-size: 12px;
}
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
}
.title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
h1 {
  font: 600 24px/34px var(--font-heading);
}
.count-badge {
  padding: 1px 10px;
  border-radius: 20px;
  background: var(--color-primary-surface);
  color: var(--color-primary);
  font-size: 12px;
  line-height: 20px;
}
.preview-badge {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.page-heading p {
  margin-top: 6px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 22px;
}
.publish-button {
  height: 40px;
  box-shadow: none;
}
.status-filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}
.status-filters .ant-btn {
  height: 32px;
  padding-inline: 16px;
  border-radius: 20px;
  box-shadow: none;
}
.status-filters .ant-btn-text {
  color: var(--color-text-secondary);
  background: var(--color-surface-low);
}
.listings-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.feedback-alert {
  margin-bottom: 16px;
}
.empty-panel,
.skeleton-card {
  padding: 28px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.empty-panel {
  padding-block: 56px;
}
.empty-icon {
  display: inline-grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 32px;
}
.empty-panel h2 {
  margin-bottom: 8px;
  font-size: 18px;
}
.empty-panel p {
  margin-bottom: 20px;
  color: var(--color-text-secondary);
}
.reset-button {
  margin-left: 10px;
}
.preview-note {
  margin-top: 20px;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 22px;
}
@media (max-width: 767px) {
  .listings-layout {
    display: flex;
    flex-direction: column;
  }
  .mobile-brand {
    display: block;
    padding: 16px 20px;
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
  .listings-search {
    order: 2;
    max-width: none;
  }
  .toolbar-actions {
    width: 100%;
    justify-content: flex-end;
  }
  .listings-content {
    padding: 20px 16px;
  }
  .page-heading {
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 14px;
  }
  .page-heading p {
    font-size: 13px;
  }
  .status-filters {
    gap: 6px;
    margin-bottom: 20px;
  }
  .status-filters .ant-btn {
    padding-inline: 12px;
    font-size: 12px;
  }
  .empty-panel {
    padding-inline: 16px;
  }
}
</style>
