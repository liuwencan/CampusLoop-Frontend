<script setup lang="ts">
import { SafetyCertificateOutlined } from '@ant-design/icons-vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { MARKET_CATEGORIES } from '@/modules/market/constants/market'
import type { MarketView, ProductCategory } from '@/modules/market/types/market.types'

defineProps<{
  view: MarketView | 'publish' | 'orders' | 'account' | 'my-listings'
  activeCategory?: ProductCategory | 'all' | number
}>()
defineEmits<{
  navigate: [view: MarketView]
  action: [action: 'orders' | 'rules']
  category: [value: ProductCategory | 'all']
}>()
</script>

<template>
  <header class="market-header">
    <div class="trust-strip">
      <div class="site-shell trust-inner">
        <span class="trust-copy"
          ><SafetyCertificateOutlined /> CampusLoop 循物 · 欢迎让校园闲置循环起来</span
        >
        <nav class="quick-links" aria-label="快捷入口">
          <RouterLink :to="{ name: ROUTE_NAMES.orders }">我的订单</RouterLink>
          <RouterLink :to="{ name: ROUTE_NAMES.favorites }">我的收藏</RouterLink>
          <RouterLink :to="{ name: ROUTE_NAMES.history }">浏览历史</RouterLink>
          <RouterLink :to="{ name: ROUTE_NAMES.verification }">身份认证</RouterLink>
        </nav>
      </div>
    </div>

    <div class="main-header">
      <div class="site-shell main-header-inner">
        <RouterLink
          class="brand-link"
          :to="{ name: ROUTE_NAMES.market }"
          aria-label="CampusLoop 市场首页"
          @click="$emit('navigate', 'market')"
        >
          <BrandMark compact />
        </RouterLink>
        <div class="search-slot"><slot name="search" /></div>
        <div class="header-actions"><slot name="actions" /></div>
      </div>
    </div>

    <nav class="category-nav" aria-label="商品分类">
      <div class="site-shell category-inner">
        <div class="category-list">
          <button
            v-for="item in MARKET_CATEGORIES"
            :key="item.value"
            type="button"
            :class="{ active: activeCategory === item.value }"
            :aria-current="activeCategory === item.value ? 'page' : undefined"
            @click="$emit('category', item.value)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.market-header {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border-soft);
}
.site-shell {
  width: min(1600px, calc(100% - 48px));
  margin: 0 auto;
}
.trust-strip {
  min-height: 28px;
  background: #f3f6fa;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.trust-inner,
.main-header-inner,
.category-inner {
  display: flex;
  align-items: center;
}
.trust-inner {
  justify-content: space-between;
  min-height: 28px;
  gap: 16px;
}
.trust-copy,
.quick-links,
.quick-links a {
  display: inline-flex;
  align-items: center;
}
.trust-copy {
  gap: 5px;
  white-space: nowrap;
}
.trust-copy :deep(.anticon) {
  color: var(--color-primary);
}
.quick-links {
  gap: 18px;
}
.quick-links a {
  color: var(--color-text-secondary);
  text-decoration: none;
  white-space: nowrap;
}
.quick-links a:hover {
  color: var(--color-primary);
}
.main-header {
  background: var(--color-surface);
}
.main-header-inner {
  min-height: 68px;
  gap: 26px;
}
.brand-link {
  flex: 0 0 auto;
  color: var(--color-text);
  text-decoration: none;
}
.search-slot {
  flex: 1 1 600px;
  min-width: 160px;
}
.header-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 0 0 auto;
  gap: 10px;
}
.category-nav {
  background: var(--color-surface);
  border-top: 1px solid var(--color-surface-container);
}
.category-inner {
  justify-content: space-between;
  min-height: 40px;
  gap: 18px;
}
.category-list {
  display: flex;
  align-items: stretch;
  gap: 28px;
  min-width: 0;
}
.category-list button {
  position: relative;
  min-height: 40px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text-secondary);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.category-list button::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: transparent;
  content: '';
}
.category-list button:hover,
.category-list button.active {
  color: var(--color-primary);
}
.category-list button.active {
  font-weight: 600;
}
.category-list button.active::after {
  background: var(--color-primary);
}
@media (max-width: 767px) {
  .site-shell {
    width: calc(100% - 32px);
  }
  .trust-inner {
    min-height: 30px;
  }
  .trust-copy {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .quick-links {
    display: none;
  }
  .main-header-inner {
    flex-wrap: wrap;
    gap: 10px 14px;
    padding: 12px 0;
  }
  .search-slot {
    order: 3;
    flex-basis: 100%;
  }
  .header-actions {
    margin-left: auto;
  }
  .category-inner {
    overflow-x: auto;
  }
  .category-list {
    gap: 22px;
  }
}
</style>
