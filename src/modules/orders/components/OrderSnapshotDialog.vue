<script setup lang="ts">
import { ref } from 'vue'
import { Alert, Button, Empty, Modal, Skeleton, Tag } from 'ant-design-vue'
import { CameraOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { orderApi } from '@/api/order/order.api'
import { ItemImageGallery } from '@/modules/market'
import { normalizeError } from '@/services/http/error'
import { toItemSnapshot } from '../model/order.mapper'

const props = defineProps<{ orderId: number }>()
const open = ref(false)
const loading = ref(false)
const failure = ref('')
const snapshot = ref<ReturnType<typeof toItemSnapshot> | null>(null)
let revision = 0

async function showSnapshot(): Promise<void> {
  const current = ++revision
  open.value = true
  loading.value = true
  failure.value = ''
  snapshot.value = null
  try {
    const order = await orderApi.detail(props.orderId)
    if (current !== revision) return
    if (order.id !== props.orderId) {
      failure.value = '商品快照与当前订单不匹配。'
      return
    }
    if (order.snapshot) snapshot.value = toItemSnapshot(order.snapshot)
  } catch (error) {
    if (current === revision) failure.value = normalizeError(error).message
  } finally {
    if (current === revision) loading.value = false
  }
}
</script>

<template>
  <Button size="small" class="snapshot-trigger" @click="showSnapshot">
    <CameraOutlined />查看商品快照
  </Button>
  <Modal v-model:open="open" centered title="商品快照" :width="760" :footer="null" destroy-on-close>
    <div class="snapshot-body" :aria-busy="loading">
      <Skeleton v-if="loading" active :paragraph="{ rows: 5 }" />
      <Alert
        v-else-if="failure"
        type="error"
        show-icon
        message="商品快照加载失败"
        :description="failure"
      >
        <template #action>
          <Button size="small" @click="showSnapshot"><ReloadOutlined />重试</Button>
        </template>
      </Alert>
      <article v-else-if="snapshot" class="snapshot-card">
        <ItemImageGallery
          v-if="snapshot.images.length"
          class="snapshot-gallery"
          :images="snapshot.images"
          :title="snapshot.title"
        />
        <div class="snapshot-info">
          <h2>{{ snapshot.title }}</h2>
          <strong>¥{{ snapshot.price }}</strong>
          <div>
            <Tag>{{ snapshot.category }}</Tag><Tag color="blue">{{ snapshot.condition }}</Tag>
          </div>
          <p>{{ snapshot.description }}</p>
          <small v-if="snapshot.createdAt">快照时间 {{ snapshot.createdAt }}</small>
        </div>
      </article>
      <Empty v-else description="该订单暂无商品快照" />
    </div>
  </Modal>
</template>

<style scoped>
.snapshot-trigger {
  height: 32px;
  padding-inline: 12px;
  font-size: 13px;
}
.snapshot-body {
  max-height: calc(100dvh - 144px);
  overflow-y: auto;
  padding: 12px 2px 2px;
}
.snapshot-card {
  display: flex;
  gap: 24px;
}
.snapshot-card .snapshot-gallery {
  flex: 0 0 48%;
  align-self: flex-start;
  min-height: 0;
  aspect-ratio: 1;
}
.snapshot-info {
  min-width: 0;
  display: grid;
  align-content: start;
  gap: 12px;
  overflow-wrap: anywhere;
}
.snapshot-info h2 {
  font-size: 20px;
}
.snapshot-info strong {
  font: 600 22px/1.4 var(--font-mono);
  color: var(--color-primary);
}
.snapshot-info p {
  white-space: pre-wrap;
  line-height: 1.8;
}
.snapshot-info small {
  color: var(--color-text-secondary);
}
@media (max-width: 767px) {
  .snapshot-card {
    flex-direction: column;
    gap: 16px;
  }
  .snapshot-card .snapshot-gallery {
    width: 100%;
    flex: none;
    aspect-ratio: auto;
  }
}
</style>
