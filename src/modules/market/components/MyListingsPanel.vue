<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Alert, Button, Empty, Modal, Pagination, Result, Skeleton } from 'ant-design-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import MyListingCard from '@/modules/market/components/MyListingCard.vue'
import { useMyListings } from '@/modules/market/composables/useMyListings'
import { LISTING_FILTERS } from '@/modules/market/constants/listings'

const {
  filter,
  hasFilters,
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
const page = ref(1)
const pageSize = 8
const pagedItems = computed(() =>
  visibleItems.value.slice((page.value - 1) * pageSize, page.value * pageSize),
)
watch(filter, () => {
  page.value = 1
})
watch(
  () => visibleItems.value.length,
  (total) => {
    page.value = Math.min(page.value, Math.max(1, Math.ceil(total / pageSize)))
  },
)

function confirmShelfChange(id: number): void {
  const item = visibleItems.value.find((entry) => entry.id === id)
  if (!item || busyIds.value.includes(id)) return
  const takeOff = item.status === 'on-sale'
  Modal.confirm({
    title: takeOff ? '确认下架商品？' : '确认重新提交上架？',
    content: takeOff
      ? `下架后「${item.title}」将不再展示在市场，可在我的商品中重新编辑并提交审核。`
      : `「${item.title}」将使用当前商品信息提交审核，审核通过后上架。`,
    okText: takeOff ? '确认下架' : '提交审核',
    cancelText: '取消',
    onOk: () => toggleShelf(id),
  })
}
</script>

<template>
  <section class="my-listings-panel" aria-label="我的商品">
    <nav class="listing-filters" aria-label="我的商品状态筛选">
      <Button
        v-for="tab in LISTING_FILTERS"
        :key="tab.value"
        :type="filter === tab.value ? 'primary' : 'text'"
        :aria-pressed="filter === tab.value"
        @click="filter = tab.value"
      >
        {{ tab.label }}
      </Button>
    </nav>
    <Alert v-if="actionError" type="error" show-icon :message="actionError" role="alert" />
    <Alert v-if="feedback" type="success" show-icon :message="feedback" role="status" />
    <div v-if="loading" aria-label="正在加载我的商品"><Skeleton active /></div>
    <Result v-else-if="failure" status="warning" title="我的商品加载失败" :sub-title="failure">
      <template #extra><Button type="primary" @click="load">重新加载</Button></template>
    </Result>
    <div v-else-if="pagedItems.length" class="listing-list" aria-label="我的商品列表">
      <MyListingCard
        v-for="item in pagedItems"
        :key="item.id"
        :item="item"
        :demo="isDemo"
        :busy="busyIds.includes(item.id)"
        @toggle-shelf="confirmShelfChange"
      />
    </div>
    <Empty
      v-else
      :image="Empty.PRESENTED_IMAGE_SIMPLE"
      :description="hasFilters ? '暂无符合条件的商品' : '还没有发布过商品'"
    >
      <Button v-if="hasFilters" @click="resetFilters">查看全部商品</Button>
      <RouterLink v-else :to="{ name: ROUTE_NAMES.publish }"
        ><Button type="primary">发布第一件商品</Button></RouterLink
      >
    </Empty>
    <Pagination
      v-if="!loading && !failure && visibleItems.length > pageSize"
      v-model:current="page"
      :page-size="pageSize"
      :total="visibleItems.length"
      :show-size-changer="false"
    />
  </section>
</template>

<style scoped>
.my-listings-panel {
  display: grid;
  gap: 20px;
  padding: 28px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.listing-filters {
  display: flex;
  align-items: center;
  gap: 12px;
}
.listing-filters {
  flex-wrap: wrap;
  gap: 8px;
}
.listing-list {
  display: grid;
  gap: 16px;
}
.ant-pagination {
  justify-self: end;
}
@media (max-width: 767px) {
  .my-listings-panel {
    padding: 18px;
  }
}
</style>
