<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Avatar, Tag, Tooltip } from 'ant-design-vue'
import { HeartFilled, HeartOutlined, PictureOutlined, UserOutlined } from '@ant-design/icons-vue'
import type { MarketProduct } from '@/modules/market/types/market.types'
import { CONDITION_TAG_COLORS, conditionLabel } from '@/modules/market/constants/market'

const props = defineProps<{ product: MarketProduct; favorite: boolean }>()
defineEmits<{ favorite: [id: number]; preview: [product: MarketProduct] }>()
const condition = computed(() => conditionLabel(props.product.condition))
const descriptionOverflow = ref(false)
function checkDescriptionOverflow(event: MouseEvent): void {
  const element = event.currentTarget as HTMLElement
  descriptionOverflow.value = element.scrollWidth > element.clientWidth
}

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
    <div class="product-title-row">
      <button class="product-title" :title="product.title" @click="$emit('preview', product)">
        {{ product.title }}
      </button>
      <div class="product-stats">
        <span>浏览 {{ product.viewCount ?? '—' }}</span>
        <span>收藏 {{ product.favoriteCount ?? '—' }}</span>
      </div>
    </div>
    <Tooltip
      v-if="product.description"
      :title="descriptionOverflow ? product.description : undefined"
      :overlay-inner-style="{ maxHeight: '40vh', overflowY: 'auto', whiteSpace: 'pre-wrap' }"
    >
      <p class="product-description" @mouseenter="checkDescriptionOverflow">
        {{ product.description }}
      </p>
    </Tooltip>
    <div class="product-price-row">
      <strong class="product-price">¥{{ product.price.toFixed(2) }}</strong>
      <Tag class="condition-tag" :color="CONDITION_TAG_COLORS[condition]" :title="condition">{{
        condition
      }}</Tag>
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
      <span class="sale-tag">在售</span>
    </div>
  </article>
</template>

<style scoped>
.product-card {
  display: flex;
  flex-direction: column;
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
.product-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 10px 2px 0;
  line-height: 20px;
}
.product-title {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text);
  text-align: left;
  font-size: 13px;
  font-weight: 600;
  line-height: inherit;
  cursor: pointer;
}
.product-title:hover {
  color: var(--color-primary);
}
.product-stats {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  white-space: nowrap;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.product-description {
  margin: 3px 2px 0;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 18px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.product-price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: auto 2px 0;
  padding-top: 8px;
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
  padding: 1px 8px;
  border-radius: 20px;
  font-size: 11px;
  line-height: 17px;
}
.condition-tag {
  min-width: 0;
  margin-inline-end: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sale-tag {
  flex-shrink: 0;
  margin-left: auto;
  background: var(--color-success-surface);
  color: var(--color-success);
}
.product-seller {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  margin: 8px 2px 0;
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
@media (max-width: 480px) {
  .product-card {
    padding: 8px;
    border-radius: 12px;
  }
  .product-title-row {
    margin-inline: 0;
  }
  .product-title {
    font-size: 12px;
  }
  .product-stats {
    gap: 5px;
    font-size: 11px;
  }
  .product-price {
    font-size: 15px;
  }
  .product-description,
  .product-seller {
    margin-inline: 0;
    font-size: 11px;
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
