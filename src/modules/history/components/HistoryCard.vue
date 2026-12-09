<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Button } from 'ant-design-vue'
import { CloseOutlined, EnvironmentOutlined, PictureOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { historyTimeLabel } from '../model/history.mapper'
import type { HistoryRecord } from '../types/history.types'

const props = defineProps<{ record: HistoryRecord; busy: boolean }>()
defineEmits<{ remove: [record: HistoryRecord] }>()
const imageFailed = ref(false)
const available = computed(() => props.record.status === 'on-sale')
const statusLabel = computed(() =>
  props.record.status === 'on-sale' ? '在售' : props.record.status === 'sold' ? '已售出' : '已下架',
)
const detailTarget = computed(() => ({
  name: props.record.demo ? ROUTE_NAMES.demoItemDetail : ROUTE_NAMES.itemDetail,
  params: { id: props.record.id },
}))
watch(
  () => props.record.image,
  () => {
    imageFailed.value = false
  },
)
</script>

<template>
  <article class="history-card" :class="{ inactive: !available }">
    <component
      :is="available ? 'RouterLink' : 'div'"
      class="product-summary"
      :to="available ? detailTarget : undefined"
      :aria-label="available ? `查看${record.title}` : undefined"
    >
      <span class="product-image">
        <img
          v-if="record.image && !imageFailed"
          :src="record.image"
          :alt="record.title"
          loading="lazy"
          @error="imageFailed = true"
        />
        <span v-else class="image-fallback"><PictureOutlined /><span>暂无图片</span></span>
      </span>
      <span class="product-copy">
        <span class="title-row"
          ><strong :title="record.title">{{ record.title }}</strong
          ><span class="status-tag">{{ statusLabel }}</span></span
        >
        <span class="product-meta">
          <b
            >¥{{
              record.price.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })
            }}</b
          >
          <span class="condition-tag">{{ record.condition }}</span>
          <span class="location" :title="record.location"
            ><EnvironmentOutlined />{{ record.location }}</span
          >
        </span>
      </span>
    </component>
    <div class="history-actions">
      <time
        v-if="record.viewedAt !== null"
        class="viewed-at"
        :datetime="new Date(record.viewedAt).toISOString()"
        >{{ historyTimeLabel(record.viewedAt) }}</time
      >
      <RouterLink v-if="available" :to="detailTarget" :aria-label="`查看${record.title}详情`"
        ><Button size="small">查看详情</Button></RouterLink
      >
      <Button v-else size="small" disabled :title="`${statusLabel}商品暂不可查看`">查看详情</Button>
      <Button
        v-if="record.demo"
        type="text"
        class="remove-button"
        :disabled="busy"
        :aria-label="`删除${record.title}的浏览记录`"
        @click="$emit('remove', record)"
        ><CloseOutlined
      /></Button>
    </div>
  </article>
</template>

<style scoped>
.history-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  transition:
    border-color 150ms,
    box-shadow 150ms;
}
.history-card:hover {
  border-color: var(--color-primary-border);
  box-shadow: 0 5px 16px var(--color-card-shadow);
}
.product-summary {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  flex: 1;
  color: var(--color-text);
  text-decoration: none;
}
.product-image {
  display: block;
  width: 112px;
  height: 84px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 10px;
  background: var(--color-surface-low);
}
.product-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.product-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
}
.title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.title-row strong {
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.status-tag,
.condition-tag {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 20px;
  font-size: 12px;
  line-height: 18px;
}
.status-tag {
  color: var(--color-success-text);
  background: var(--color-success-surface);
}
.condition-tag {
  color: var(--color-text-secondary);
  background: var(--color-surface-low);
}
.product-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.product-meta b {
  color: var(--color-primary);
  font: 600 18px/24px var(--font-mono);
}
.location {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.history-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.viewed-at {
  color: var(--color-text-secondary);
  font: 12px/20px var(--font-mono);
  white-space: nowrap;
}
.history-actions .ant-btn {
  height: 32px;
  padding-inline: 14px;
  border: 0;
  border-radius: 10px;
  background: var(--color-surface-low);
  font-size: 12px;
  box-shadow: none;
}
.history-actions .remove-button {
  width: 36px;
  height: 36px;
  padding: 0;
  color: var(--color-text-secondary);
  background: transparent;
}
.history-actions .remove-button:hover {
  color: var(--color-error);
  background: var(--color-surface-low);
}
.inactive .product-meta b,
.inactive .title-row strong {
  color: var(--color-text-secondary);
}
.inactive .status-tag {
  color: var(--color-text-secondary);
  background: var(--color-surface-container);
}
.inactive .product-image img {
  opacity: 0.75;
}
.image-fallback {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.image-fallback .anticon {
  font-size: 22px;
}
@media (min-width: 768px) and (max-width: 1100px) {
  .history-card {
    gap: 12px;
    padding: 14px;
  }
  .product-summary {
    gap: 12px;
  }
  .product-image {
    width: 96px;
    height: 72px;
  }
  .history-actions {
    gap: 8px;
  }
  .title-row strong {
    font-size: 13px;
  }
  .viewed-at {
    font-size: 11px;
  }
  .product-meta b {
    font-size: 16px;
  }
}
@media (max-width: 767px) {
  .history-card {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
  }
  .product-summary {
    gap: 12px;
  }
  .product-image {
    width: 88px;
    height: 66px;
  }
  .title-row {
    flex-wrap: wrap;
    gap: 4px;
  }
  .title-row strong {
    font-size: 13px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .product-meta {
    gap: 6px;
  }
  .product-meta b {
    font-size: 16px;
  }
  .location {
    width: 100%;
    font-size: 11px;
    overflow-wrap: anywhere;
  }
  .status-tag,
  .condition-tag {
    font-size: 10px;
    padding-inline: 6px;
  }
  .history-actions {
    justify-content: flex-end;
    gap: 8px;
  }
  .viewed-at {
    margin-right: auto;
    font-size: 11px;
  }
}
</style>
