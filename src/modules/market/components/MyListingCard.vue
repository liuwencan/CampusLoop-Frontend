<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Alert, Button, Tag } from 'ant-design-vue'
import {
  EditOutlined,
  EnvironmentOutlined,
  EyeInvisibleOutlined,
  PictureOutlined,
  UploadOutlined,
} from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { LISTING_STATUS_LABELS } from '@/modules/market/constants/listings'
import type { MyListing } from '@/modules/market/types/listing.types'

const props = defineProps<{ item: MyListing; demo: boolean; busy: boolean; readOnly?: boolean }>()
defineEmits<{ toggleShelf: [id: number] }>()
const imageFailed = ref(false)
watch(
  () => props.item.image,
  () => {
    imageFailed.value = false
  },
)
const editTarget = computed(() => ({
  name: ROUTE_NAMES.itemEdit,
  params: { id: props.demo ? `demo-${props.item.id}` : props.item.id },
}))
const detailTarget = computed(() => ({
  name: props.demo ? ROUTE_NAMES.demoItemDetail : ROUTE_NAMES.itemDetail,
  params: { id: props.item.id },
}))
const price = computed(
  () =>
    `¥${props.item.price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`,
)
const editable = computed(() => !['pending', 'sold'].includes(props.item.status))
</script>

<template>
  <article class="listing-card" :class="[item.status, { busy }]" :aria-busy="busy">
    <div class="card-main">
      <div class="item-overview">
        <component
          :is="item.status === 'on-sale' ? 'RouterLink' : 'div'"
          :to="item.status === 'on-sale' ? detailTarget : undefined"
          class="item-image"
          :aria-label="item.status === 'on-sale' ? `查看${item.title}` : undefined"
        >
          <img
            v-if="item.image && !imageFailed"
            :src="item.image"
            :alt="item.title"
            loading="lazy"
            @error="imageFailed = true"
          />
          <PictureOutlined v-else aria-label="暂无商品图片" />
        </component>
        <div class="item-summary">
          <div class="item-title">
            <h2>
              <RouterLink v-if="item.status === 'on-sale'" :to="detailTarget">{{
                item.title
              }}</RouterLink>
              <template v-else>{{ item.title }}</template>
            </h2>
            <Tag class="status-tag" :class="item.status">{{
              LISTING_STATUS_LABELS[item.status]
            }}</Tag>
          </div>
          <div class="item-meta">
            <span class="item-price">{{ price }}</span>
            <span class="condition-tag">{{ item.condition }}</span>
            <span class="item-location"><EnvironmentOutlined />{{ item.location }}</span>
            <span
              v-if="item.status === 'on-sale' && (item.views != null || item.favorites != null)"
              class="item-stats"
            >
              <template v-if="item.views != null">浏览 {{ item.views }}</template>
              <template v-if="item.views != null && item.favorites != null"> · </template>
              <template v-if="item.favorites != null">收藏 {{ item.favorites }}</template>
            </span>
            <span v-if="item.status === 'pending'" class="review-hint">等待人工审核</span>
          </div>
        </div>
      </div>
      <div v-if="editable && !readOnly" class="item-actions">
        <RouterLink :to="editTarget" :tabindex="busy ? -1 : undefined" :class="{ disabled: busy }">
          <Button :type="item.status === 'rejected' ? 'primary' : 'text'" :disabled="busy">
            <EditOutlined />{{ item.status === 'rejected' ? '修改并重提' : '编辑商品' }}
          </Button>
        </RouterLink>
        <Button
          v-if="item.status === 'on-sale' || item.status === 'off-shelf'"
          :loading="busy"
          :aria-label="`${item.status === 'on-sale' ? '下架' : '重新上架'}${item.title}`"
          @click="$emit('toggleShelf', item.id)"
        >
          <EyeInvisibleOutlined v-if="item.status === 'on-sale'" /><UploadOutlined v-else />
          {{ item.status === 'on-sale' ? '下架商品' : '重新上架' }}
        </Button>
      </div>
    </div>
    <Alert
      v-if="item.status === 'rejected'"
      class="rejection-notice"
      type="error"
      show-icon
      :message="`驳回原因：${item.rejectionReason || '请查看审核反馈，补充商品信息后重新提交审核。'}`"
    />
  </article>
</template>

<style scoped>
.listing-card {
  padding: 20px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.listing-card.rejected {
  border-color: var(--color-error-border);
}
.card-main,
.item-overview,
.item-title,
.item-meta,
.item-actions {
  display: flex;
  align-items: center;
}
.card-main {
  justify-content: space-between;
  gap: 24px;
}
.item-overview {
  flex: 1;
  gap: 16px;
  min-width: 0;
}
.item-image {
  display: grid;
  place-items: center;
  width: 128px;
  aspect-ratio: 4 / 3;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 10px;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 28px;
}
.item-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.off-shelf .item-image img,
.sold .item-image img {
  opacity: 0.75;
}
.item-summary {
  min-width: 0;
}
.item-title {
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-bottom: 6px;
}
h2 {
  font-size: 15px;
  font-weight: 600;
  line-height: 24px;
  overflow-wrap: anywhere;
}
h2 a {
  color: var(--color-text);
  text-decoration: none;
}
h2 a:hover {
  color: var(--color-primary);
}
.status-tag {
  margin: 0;
  border: 0;
  border-radius: 20px;
  padding-inline: 10px;
  font-size: 12px;
}
.status-tag.on-sale {
  color: var(--color-success-text);
  background: var(--color-success-surface);
}
.status-tag.pending {
  color: var(--color-info-text);
  background: var(--color-info-surface);
}
.status-tag.rejected {
  color: var(--color-error);
  background: var(--color-error-surface);
}
.status-tag.off-shelf,
.status-tag.sold {
  color: var(--color-text-secondary);
  background: var(--color-surface-container);
}
.item-meta {
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 20px;
}
.item-price {
  color: var(--color-primary);
  font: 500 18px/26px var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.off-shelf .item-price,
.sold .item-price {
  color: var(--color-text-secondary);
}
.condition-tag {
  padding: 0 8px;
  background: var(--color-surface-low);
  border-radius: 20px;
  white-space: nowrap;
}
.item-location {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.item-stats {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.item-actions {
  flex-shrink: 0;
  gap: 10px;
}
.item-actions .ant-btn {
  height: 34px;
  padding-inline: 14px;
  border-radius: 10px;
  font-size: 12px;
  box-shadow: none;
}
.item-actions .ant-btn-text {
  background: var(--color-surface-low);
}
.item-actions a.disabled {
  pointer-events: none;
}
.rejection-notice {
  margin-top: 16px;
  border: 0;
  border-radius: 10px;
  background: var(--color-error-surface);
}
.rejection-notice :deep(.ant-alert-message) {
  color: var(--color-error);
  font-size: 12px;
  line-height: 22px;
}
@media (max-width: 1100px) {
  .card-main {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }
  .item-overview {
    flex: auto;
  }
  .item-actions {
    margin-left: 144px;
  }
}
@media (max-width: 767px) {
  .listing-card {
    padding: 16px;
  }
  .item-overview {
    gap: 12px;
  }
  .item-image {
    width: 88px;
  }
  .item-actions {
    margin-left: 100px;
    flex-wrap: wrap;
  }
  h2 {
    font-size: 14px;
    line-height: 22px;
  }
  .item-price {
    font-size: 16px;
  }
  .item-meta {
    gap: 4px 8px;
  }
}
@media (max-width: 400px) {
  .item-actions {
    margin-left: 0;
  }
}
</style>
