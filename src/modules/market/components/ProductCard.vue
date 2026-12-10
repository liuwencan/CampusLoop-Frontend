<script setup lang="ts">
import { ref, watch } from 'vue'
import { Avatar } from 'ant-design-vue'
import {
  EnvironmentOutlined,
  HeartFilled,
  HeartOutlined,
  PictureOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import type { MarketProduct } from '@/modules/market/types/market.types'
import { conditionLabel } from '@/modules/market/constants/market'

const props = defineProps<{ product: MarketProduct; favorite: boolean }>()
defineEmits<{ favorite: [id: number]; preview: [product: MarketProduct] }>()
const imageFailed = ref(false)
const imageSource = ref(props.product.image)
watch(
  () => props.product.image,
  () => {
    imageFailed.value = false
    imageSource.value = props.product.image
  },
)
function handleImageError(): void {
  const fallback = `/images/market/product-${((Math.abs(props.product.id) - 1) % 8) + 1}.png`
  if (imageSource.value !== fallback) {
    imageSource.value = fallback
    return
  }
  imageFailed.value = true
}
</script>

<template>
  <article class="product-card">
    <div class="product-media">
      <button
        class="preview-button"
        :aria-label="`查看${product.title}`"
        @click="$emit('preview', product)"
      >
        <img
          v-if="imageSource && !imageFailed"
          :src="imageSource"
          :alt="product.title"
          loading="lazy"
          @error="handleImageError"
        />
        <span v-else class="image-fallback"
          ><PictureOutlined /><span>{{ product.title }}</span></span
        >
      </button>
      <button
        class="favorite-button"
        :class="{ selected: favorite }"
        :aria-label="`${favorite ? '取消收藏' : '收藏'}${product.title}`"
        :aria-pressed="favorite"
        @click="$emit('favorite', product.id)"
      >
        <HeartFilled v-if="favorite" /><HeartOutlined v-else />
      </button>
    </div>
    <button class="product-title" @click="$emit('preview', product)">{{ product.title }}</button>
    <div class="product-price-row">
      <strong class="product-price">¥{{ product.price.toFixed(2) }}</strong>
      <span class="condition-tag">{{ conditionLabel(product.condition) }}</span>
    </div>
    <div class="product-seller" aria-label="卖家信息">
      <Avatar
        :key="`${product.sellerId}-${product.sellerAvatarUrl}`"
        :size="24"
        :src="product.sellerAvatarUrl || undefined"
        :alt="`${product.sellerName}的头像`"
      >
        <template #icon><UserOutlined /></template>
      </Avatar>
      <span class="seller-name" :title="product.sellerName">{{ product.sellerName }}</span>
    </div>
    <div class="product-footer">
      <span class="product-location" :title="product.location"
        ><EnvironmentOutlined />{{ product.location }}</span
      >
      <span class="sale-tag">在售</span>
    </div>
  </article>
</template>

<style scoped>
.product-card {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  transition:
    border-color 150ms,
    box-shadow 150ms;
}
.product-card:hover {
  border-color: var(--color-primary-border);
  box-shadow: 0 6px 20px var(--color-card-shadow);
}
.product-media {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: 11px;
  background: var(--color-surface-low);
}
.preview-button {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  padding: 0;
  background: none;
  cursor: pointer;
}
.preview-button img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  transition: transform 200ms;
}
.preview-button:hover img {
  transform: scale(1.035);
}
.image-fallback {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 16px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.image-fallback > .anticon {
  font-size: 30px;
}
.favorite-button {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--color-overlay-surface);
  border: 1px solid var(--color-feature-border);
  color: var(--color-text-secondary);
  cursor: pointer;
  font-size: 17px;
}
.favorite-button:hover,
.favorite-button.selected {
  color: var(--color-error);
}
.product-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 40px;
  margin: 8px 2px 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text);
  text-align: left;
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  cursor: pointer;
}
.product-title:hover {
  color: var(--color-primary);
}
.product-price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 0 2px 6px;
}
.product-price {
  font-family: var(--font-mono);
  font-size: 16px;
  line-height: 22px;
  font-weight: 600;
  color: var(--color-primary);
}
.condition-tag,
.sale-tag {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 20px;
  font-size: 11px;
  line-height: 17px;
}
.condition-tag {
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
}
.sale-tag {
  background: var(--color-success-surface);
  color: var(--color-success);
}
.product-seller {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 8px 2px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.product-seller :deep(.ant-avatar) {
  flex-shrink: 0;
  background: var(--color-surface-container);
  color: var(--color-text-secondary);
}
.seller-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.product-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 2px 0;
  border-top: 1px solid var(--color-surface-container);
}
.product-location {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--color-text-secondary);
  font-size: 12px;
}
@media (max-width: 480px) {
  .product-card {
    padding: 8px;
    border-radius: 12px;
  }
  .product-title {
    min-height: 44px;
    font-size: 12px;
    margin-inline: 0;
  }
  .product-price {
    font-size: 15px;
  }
  .product-seller {
    margin-inline: 0;
    font-size: 11px;
  }
  .product-footer {
    padding-inline: 0;
    gap: 3px;
  }
  .product-location {
    font-size: 10px;
    gap: 2px;
  }
  .sale-tag {
    padding-inline: 5px;
    font-size: 10px;
  }
  .condition-tag {
    padding-inline: 5px;
  }
  .favorite-button {
    width: 28px;
    height: 28px;
    top: 6px;
    right: 6px;
  }
}
</style>
