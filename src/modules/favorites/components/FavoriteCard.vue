<script setup lang="ts">
import { ref, watch } from 'vue'
import { Button } from 'ant-design-vue'
import { EnvironmentOutlined, HeartFilled, PictureOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { FAVORITE_STATUS_LABELS } from '../constants/favorites'
import type { FavoriteProduct } from '../types/favorite.types'

const props = defineProps<{ product: FavoriteProduct; removing: boolean }>()
defineEmits<{ remove: [product: FavoriteProduct] }>()
const imageFailed = ref(false)
watch(
  () => props.product.image,
  () => {
    imageFailed.value = false
  },
)
</script>

<template>
  <article class="favorite-card" :class="{ inactive: product.status !== 'on-sale' }">
    <div class="product-media">
      <component
        :is="product.status === 'on-sale' ? 'RouterLink' : 'div'"
        class="product-image-link"
        :to="
          product.status === 'on-sale'
            ? {
                name: product.demo ? ROUTE_NAMES.demoItemDetail : ROUTE_NAMES.itemDetail,
                params: { id: product.id },
              }
            : undefined
        "
        :aria-label="product.status === 'on-sale' ? `查看${product.title}` : undefined"
      >
        <img
          v-if="product.image && !imageFailed"
          :src="product.image"
          :alt="product.title"
          loading="lazy"
          @error="imageFailed = true"
        />
        <span v-else class="image-fallback"><PictureOutlined /><span>暂无商品图片</span></span>
      </component>
      <Button
        class="unfavorite-button"
        shape="circle"
        :loading="removing"
        :disabled="removing"
        :aria-label="`取消收藏${product.title}`"
        :aria-busy="removing"
        @click="$emit('remove', product)"
        ><template #icon><HeartFilled v-if="!removing" /></template
      ></Button>
    </div>
    <div class="product-copy">
      <RouterLink
        v-if="product.status === 'on-sale'"
        class="product-title"
        :title="product.title"
        :to="{
          name: product.demo ? ROUTE_NAMES.demoItemDetail : ROUTE_NAMES.itemDetail,
          params: { id: product.id },
        }"
        >{{ product.title }}</RouterLink
      >
      <h2 v-else class="product-title" :title="product.title">{{ product.title }}</h2>
      <div class="price-row">
        <strong class="product-price"
          >¥{{
            product.price.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })
          }}</strong
        >
        <span class="condition-tag">{{ product.condition }}</span>
      </div>
      <div class="product-footer">
        <span class="product-location" :title="product.location"
          ><EnvironmentOutlined /><span>{{ product.location }}</span></span
        >
        <span class="status-tag">{{ FAVORITE_STATUS_LABELS[product.status] }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.favorite-card {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  transition:
    border-color 150ms,
    box-shadow 150ms;
}
.favorite-card:hover {
  border-color: var(--color-primary-border);
  box-shadow: 0 6px 20px var(--color-card-shadow);
}
.product-media {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 12px;
  background: var(--color-surface-low);
}
.product-image-link,
.product-image-link img {
  display: block;
  width: 100%;
  height: 100%;
}
.product-image-link img {
  object-fit: cover;
}
.inactive .product-image-link img {
  opacity: 0.75;
}
.image-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.image-fallback > .anticon {
  font-size: 28px;
}
.unfavorite-button {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 32px;
  min-width: 32px;
  height: 32px;
  color: var(--color-error);
  background: var(--color-surface);
  border-color: var(--color-feature-border);
  box-shadow: none;
}
.unfavorite-button:hover {
  color: var(--color-error);
  border-color: var(--color-error);
}
.product-copy {
  padding-inline: 4px;
}
.product-title {
  display: block;
  overflow: hidden;
  margin: 12px 0 8px;
  color: var(--color-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}
a.product-title:hover {
  color: var(--color-primary);
}
.price-row,
.product-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.price-row {
  margin-bottom: 8px;
}
.product-price {
  color: var(--color-primary);
  font: 600 18px/24px var(--font-mono);
}
.condition-tag,
.status-tag {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 20px;
  font-size: 12px;
  line-height: 18px;
}
.condition-tag {
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
}
.product-footer {
  padding-top: 8px;
  border-top: 1px solid var(--color-surface-container);
}
.product-location {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.product-location > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.status-tag {
  background: var(--color-success-surface);
  color: var(--color-success-text);
}
.inactive .product-price,
.inactive .product-title {
  color: var(--color-text-secondary);
}
.inactive .status-tag {
  background: var(--color-surface-container);
  color: var(--color-text-secondary);
}
@media (max-width: 480px) {
  .favorite-card {
    padding: 8px;
    border-radius: 12px;
  }
  .product-copy {
    padding: 0;
  }
  .product-title {
    font-size: 12px;
    margin-top: 10px;
  }
  .product-price {
    font-size: 15px;
  }
  .price-row,
  .product-footer {
    gap: 4px;
  }
  .condition-tag,
  .status-tag {
    padding-inline: 5px;
    font-size: 10px;
  }
  .product-location {
    font-size: 10px;
    gap: 2px;
  }
  .unfavorite-button {
    top: 6px;
    right: 6px;
    width: 28px;
    min-width: 28px;
    height: 28px;
  }
}
</style>
