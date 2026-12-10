<script setup lang="ts">
import { Alert, Button, Empty, Result, Skeleton } from 'ant-design-vue'
import { HeartOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import FavoriteCard from './FavoriteCard.vue'
import { FAVORITE_FILTERS } from '../constants/favorites'
import { useFavorites } from '../composables/useFavorites'

const {
  filter,
  total,
  visibleProducts,
  loading,
  failure,
  actionError,
  feedback,
  removingIds,
  load,
  remove,
  resetFilters,
} = useFavorites()
</script>

<template>
  <section
    id="favorites-content"
    class="favorites-content"
    aria-label="我的收藏"
    tabindex="-1"
    :aria-busy="loading"
  >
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
    <section v-else-if="visibleProducts.length" class="favorites-grid" aria-label="收藏商品列表">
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
                ? '切换收藏状态，找回心仪的好物。'
                : '去市场首页逛逛，点击商品上的爱心，把喜欢的校园好物留在这里。'
            }}
          </p></template
        >
        <div class="empty-actions">
          <RouterLink :to="{ name: ROUTE_NAMES.market }"
            ><Button type="primary">前往市场首页</Button></RouterLink
          ><Button v-if="filter !== 'all'" @click="resetFilters">清除筛选</Button>
        </div>
      </Empty>
    </section>
  </section>
</template>

<style scoped>
.favorites-content {
  min-width: 0;
}
.status-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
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
@media (min-width: 768px) and (max-width: 1100px) {
  .favorites-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 767px) {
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
}
@media (max-width: 359px) {
  .favorites-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
