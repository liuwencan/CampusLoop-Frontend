<script setup lang="ts">
import { RightOutlined, ShoppingOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import type { ChatProduct } from '@/modules/messages/types/chat.types'

defineProps<{ product: ChatProduct; compact?: boolean }>()
</script>

<template>
  <component
    :is="product.available ? 'RouterLink' : 'div'"
    class="chat-product"
    :class="{ compact, unavailable: !product.available }"
    :to="
      product.available
        ? {
            name: ROUTE_NAMES.itemDetail,
            params: { id: product.id },
          }
        : undefined
    "
  >
    <img v-if="product.image" :src="product.image" :alt="product.title" />
    <span v-else class="product-fallback"><ShoppingOutlined /></span>
    <span class="product-copy"
      ><strong>{{ product.title }}</strong
      ><span class="product-location">{{
        product.available
          ? '校内面交'
          : product.status === 'SOLD'
            ? '商品已售出'
            : '商品已下架或不可用'
      }}</span
      ><b v-if="product.price !== null"><small>¥</small>{{ product.price.toFixed(2) }}</b></span
    >
    <span v-if="product.available" class="product-link">查看商品<RightOutlined /></span>
  </component>
</template>

<style scoped>
.chat-product {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  padding: 13px 16px;
  color: var(--color-text);
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  border-radius: 11px;
  text-decoration: none;
}
.chat-product:hover {
  border-color: var(--color-primary-border);
}
.chat-product > img,
.product-fallback {
  width: 66px;
  height: 66px;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 8px;
}
.product-fallback {
  display: grid;
  place-items: center;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 24px;
}
.product-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  gap: 3px;
}
.product-copy > strong {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.product-location {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
b {
  color: var(--color-primary);
  font: 600 19px/1.4 var(--font-heading);
}
b small {
  margin-right: 3px;
  font-size: 12px;
}
b > span {
  margin-left: 10px;
  color: var(--color-text-secondary);
  font: 400 10px var(--font-body);
}
.product-link {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  font-size: 11px;
}
.product-link .anticon {
  font-size: 9px;
}
.compact {
  max-width: 325px;
}
.compact .product-link {
  display: none;
}
@media (max-width: 540px) {
  .product-link {
    display: none;
  }
  .chat-product > img,
  .product-fallback {
    width: 54px;
    height: 54px;
  }
}
</style>
