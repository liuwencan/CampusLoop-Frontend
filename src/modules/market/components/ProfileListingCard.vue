<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Avatar, Card, Tag } from 'ant-design-vue'
import { PictureOutlined, UserOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import type { MyListing } from '@/modules/market/types/listing.types'

const props = defineProps<{ item: MyListing; sellerName: string; sellerAvatar?: string }>()
const imageFailed = ref(false)
const avatarFailed = ref(false)
const onSale = computed(() => props.item.status === 'on-sale')
const detailTarget = computed(() => ({
  name: ROUTE_NAMES.itemDetail,
  params: { id: props.item.id },
}))
const price = computed(() =>
  props.item.price.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
)
watch(
  () => props.item.image,
  () => {
    imageFailed.value = false
  },
)
watch(
  () => props.sellerAvatar,
  () => {
    avatarFailed.value = false
  },
)
</script>

<template>
  <Card
    class="profile-product-card"
    :class="{ sold: !onSale }"
    :body-style="{ padding: 0 }"
    hoverable
  >
    <component
      :is="onSale ? 'RouterLink' : 'div'"
      :to="onSale ? detailTarget : undefined"
      class="product-content"
      :aria-label="onSale ? `查看${item.title}` : undefined"
    >
      <div class="product-image">
        <img
          v-if="item.image && !imageFailed"
          :src="item.image"
          :alt="item.title"
          loading="lazy"
          @error="imageFailed = true"
        />
        <span v-else class="image-placeholder"><PictureOutlined /><span>暂无商品图片</span></span>
        <span v-if="!onSale" class="sold-badge">已售出</span>
      </div>
      <div class="product-summary">
        <h3 class="product-title" :title="item.title">{{ item.title }}</h3>
        <p class="product-description" :title="item.description">{{ item.description }}</p>
        <div class="product-price-row">
          <strong class="product-price"><span>¥</span>{{ price }}</strong>
          <Tag :color="onSale ? 'success' : undefined">{{ onSale ? '在售' : '已售出' }}</Tag>
        </div>
      </div>
    </component>
    <div class="product-seller">
      <Avatar
        :size="20"
        :src="sellerAvatar && !avatarFailed ? sellerAvatar : undefined"
        @error="avatarFailed = true"
      >
        <template #icon><UserOutlined /></template>
      </Avatar>
      <span :title="sellerName">{{ sellerName }}</span>
    </div>
  </Card>
</template>

<style scoped>
.profile-product-card {
  min-width: 0;
  overflow: hidden;
  padding: 10px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  transition:
    border-color 180ms,
    box-shadow 180ms;
}
.profile-product-card:hover {
  border-color: var(--color-primary-border);
  box-shadow: 0 6px 20px var(--color-card-shadow);
}
.product-content {
  display: block;
  color: var(--color-text);
  text-decoration: none;
}
.product-image {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 11px;
  background: var(--color-surface-low);
}
.product-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 180ms;
}
a.product-content:hover img {
  transform: scale(1.035);
}
.image-placeholder {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.image-placeholder .anticon {
  font-size: 32px;
}
.sold .product-image img {
  opacity: 0.7;
}
.sold-badge {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 3px 10px;
  border-radius: 20px;
  color: var(--color-text-secondary);
  background: var(--color-surface);
  font-size: 12px;
}
.product-summary {
  padding: 10px 3px 0;
}
.product-title {
  display: -webkit-box;
  min-height: 22px;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 500;
  line-height: 22px;
  overflow-wrap: anywhere;
}
a.product-content:hover .product-title {
  color: var(--color-primary);
}
.product-description {
  min-height: 22px;
  margin: 4px 0 0;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 22px;
}
.product-description,
.product-seller > span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.product-price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.product-price {
  color: var(--color-primary);
  font: 600 23px/32px var(--font-mono);
  overflow-wrap: anywhere;
}
.product-price > span {
  margin-right: 2px;
  font-size: 14px;
}
.product-price-row :deep(.ant-tag) {
  margin: 0;
  border: 0;
  border-radius: 20px;
  font-size: 11px;
}
.sold .product-price {
  color: var(--color-text-secondary);
}
.product-seller {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 8px 3px 2px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.product-seller :deep(.ant-avatar) {
  flex-shrink: 0;
  background: var(--color-surface-container);
  color: var(--color-text-secondary);
}
@media (max-width: 480px) {
  .profile-product-card {
    padding: 7px;
    border-radius: 12px;
  }
  .product-image {
    border-radius: 8px;
  }
  .product-summary {
    padding: 8px 1px 0;
  }
  .product-title {
    min-height: 20px;
    font-size: 13px;
    line-height: 20px;
  }
  .product-description {
    font-size: 11px;
  }
  .product-price {
    font-size: 19px;
    line-height: 28px;
  }
  .product-seller {
    margin-inline: 1px;
    font-size: 11px;
  }
}
</style>
