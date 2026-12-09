<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Alert, Button, Empty, Input, Result, Skeleton } from 'ant-design-vue'
import {
  HeartOutlined,
  PlusCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import { MarketSidebar, MarketActionDialog, type MarketView } from '@/modules/market'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import FavoriteCard from '../components/FavoriteCard.vue'
import { FAVORITE_FILTERS } from '../constants/favorites'
import { useFavorites } from '../composables/useFavorites'

const route = useRoute()
const router = useRouter()
const props = defineProps<{ embedded?: boolean }>()
const auth = useAuthStore()
const activeDialog = ref<'orders' | 'rules' | null>(null)
const {
  keyword,
  filter,
  total,
  visibleProducts,
  loading,
  failure,
  actionError,
  feedback,
  removingIds,
  isDemo,
  load,
  remove,
  resetFilters,
} = useFavorites()
const accountTarget = computed(() => ({
  name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login,
  query: auth.isAuthenticated ? {} : { redirect: route.fullPath },
}))
function navigateMarket(view: MarketView): void {
  void router.push({ name: ROUTE_NAMES.market, query: view === 'history' ? { view } : {} })
}
</script>

<template>
  <div class="favorites-layout" :class="{ embedded: props.embedded }">
    <a v-if="!props.embedded" class="skip-link" href="#favorites-content">跳到收藏列表</a>
    <div v-if="!props.embedded" class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar
      v-if="!props.embedded"
      view="favorites"
      @navigate="navigateMarket"
      @action="activeDialog = $event"
    />
    <div class="favorites-workspace">
      <header v-if="!props.embedded" class="favorites-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="favorites-search"
            placeholder="在我的收藏中搜索商品标题或面交地点..."
            aria-label="搜索收藏商品标题或面交地点"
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
      <main id="favorites-content" class="favorites-content" tabindex="-1" :aria-busy="loading">
        <section class="favorites-heading" aria-labelledby="favorites-title">
          <div>
            <div class="heading-title">
              <h1 id="favorites-title">我的收藏</h1>
              <span v-if="!loading && !failure" class="count-badge" role="status"
                >共 {{ total }} 件</span
              ><span v-if="isDemo" class="preview-badge">示例预览</span>
            </div>
            <p>关注心仪的校内闲置好物，点击红心即可取消收藏。</p>
          </div>
          <div class="status-filters" role="group" aria-label="收藏状态筛选">
            <Button
              v-for="tab in FAVORITE_FILTERS"
              :key="tab.value"
              :type="filter === tab.value ? 'primary' : 'text'"
              :aria-pressed="filter === tab.value"
              @click="filter = tab.value"
              >{{ tab.label }}</Button
            >
          </div>
        </section>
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
        <section v-if="loading" class="favorites-grid" aria-label="正在加载收藏">
          <div v-for="index in 4" :key="index" class="skeleton-card">
            <Skeleton.Image active /><Skeleton active :title="false" :paragraph="{ rows: 3 }" />
          </div>
        </section>
        <section v-else-if="failure" class="empty-panel" role="alert">
          <Result status="warning" title="收藏加载失败" :sub-title="failure"
            ><template #extra
              ><Button type="primary" @click="load"><ReloadOutlined />重新加载</Button></template
            ></Result
          >
        </section>
        <section
          v-else-if="visibleProducts.length"
          class="favorites-grid"
          aria-label="收藏商品列表"
        >
          <FavoriteCard
            v-for="product in visibleProducts"
            :key="product.id"
            :product="product"
            :removing="removingIds.includes(product.id)"
            @remove="remove"
          />
        </section>
        <section v-else class="empty-panel" aria-label="暂无收藏商品">
          <Empty :image="Empty.PRESENTED_IMAGE_SIMPLE">
            <template #image
              ><span class="empty-heart"><HeartOutlined /></span
            ></template>
            <template #description
              ><h2>{{ total ? '暂无符合条件的收藏商品' : '还没有收藏的商品' }}</h2>
              <p>
                {{
                  total
                    ? '试试其他关键词或切换收藏状态，找回心仪的好物。'
                    : '去市场首页逛逛，点击商品上的爱心，把喜欢的校园好物留在这里。'
                }}
              </p></template
            >
            <div class="empty-actions">
              <RouterLink :to="{ name: ROUTE_NAMES.market }"
                ><Button type="primary">前往市场首页</Button></RouterLink
              ><Button v-if="keyword || filter !== 'all'" @click="resetFilters">清除筛选</Button>
            </div>
          </Empty>
        </section>
        <p v-if="isDemo" class="preview-note">
          当前为示例收藏，仅在本次浏览中保留。<RouterLink :to="accountTarget"
            >登录查看我的收藏</RouterLink
          >
        </p>
      </main>
    </div>
    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
  </div>
</template>

<style scoped>
.favorites-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.favorites-layout.embedded {
  display: block;
  min-height: 0;
}
.favorites-layout.embedded .favorites-content {
  padding: 0;
}
.favorites-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.favorites-toolbar {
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
.favorites-search {
  max-width: 580px;
  min-height: 40px;
  padding-inline: 15px;
  border-radius: 24px;
  background: var(--color-surface-low);
}
.favorites-search :deep(.ant-input) {
  background: transparent;
  font-size: 14px;
}
.favorites-search :deep(.ant-input::placeholder) {
  color: var(--color-text-secondary);
}
.favorites-search :deep(.ant-input-prefix) {
  margin-right: 10px;
  color: var(--color-text-secondary);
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
.favorites-content {
  width: 100%;
  margin: 0 auto;
  padding: 24px;
}
.favorites-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 24px;
}
.heading-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
h1 {
  font: 600 24px/32px var(--font-heading);
}
.count-badge,
.preview-badge {
  padding: 1px 10px;
  border-radius: 20px;
  font-size: 12px;
  line-height: 20px;
}
.count-badge {
  color: var(--color-primary);
  background: var(--color-primary-surface);
  font-variant-numeric: tabular-nums;
}
.preview-badge {
  padding-inline: 0;
  color: var(--color-text-secondary);
}
.favorites-heading p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 22px;
}
.status-filters {
  display: flex;
  align-items: center;
  gap: 8px;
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
.status-filters .ant-btn-text:hover {
  background: var(--color-surface-container);
}
.favorites-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}
.feedback-alert {
  margin-bottom: 20px;
}
.skeleton-card {
  overflow: hidden;
  padding: 12px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.skeleton-card :deep(.ant-skeleton-element),
.skeleton-card :deep(.ant-skeleton-image) {
  width: 100%;
}
.skeleton-card :deep(.ant-skeleton-image) {
  height: auto;
  aspect-ratio: 4 / 3;
  margin-bottom: 16px;
}
.empty-panel {
  display: grid;
  place-items: center;
  min-height: 330px;
  padding: 48px 24px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.empty-panel :deep(.ant-empty-image) {
  height: 64px;
}
.empty-heart {
  display: inline-grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  color: var(--color-text-secondary);
  background: var(--color-surface-low);
  font-size: 28px;
}
.empty-panel h2 {
  color: var(--color-text);
  font-size: 18px;
  font-weight: 600;
}
.empty-panel p {
  max-width: 460px;
  margin: 6px auto 20px;
  color: var(--color-text-secondary);
  font-size: 14px;
}
.empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
.preview-note {
  margin-top: 24px;
  color: var(--color-text-secondary);
  font-size: 12px;
  text-align: center;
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
@media (min-width: 768px) and (max-width: 1100px) {
  .favorites-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
  .favorites-layout {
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
  .favorites-search {
    flex-basis: 100%;
    max-width: none;
  }
  .toolbar-actions {
    width: 100%;
    justify-content: flex-end;
    gap: 8px;
  }
  .toolbar-actions .ant-btn {
    font-size: 13px;
  }
  .favorites-content {
    padding: 24px 16px;
  }
  .favorites-heading {
    gap: 16px;
  }
  .favorites-heading p {
    font-size: 12px;
  }
  .status-filters {
    gap: 6px;
  }
  .status-filters .ant-btn {
    padding-inline: 14px;
    font-size: 12px;
  }
  .favorites-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .preview-note {
    font-size: 11px;
    line-height: 20px;
  }
}
@media (max-width: 359px) {
  .favorites-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
