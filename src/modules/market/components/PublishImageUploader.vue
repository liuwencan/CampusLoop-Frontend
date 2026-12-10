<script setup lang="ts">
import { ref } from 'vue'
import { Button, Modal, Progress } from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CloseOutlined,
  HolderOutlined,
  PictureOutlined,
  ReloadOutlined,
} from '@ant-design/icons-vue'
import { IMAGE_ACCEPT, PUBLISH_LIMITS } from '@/modules/market/constants/publish'
import type { PublishImage } from '@/modules/market/types/publish.types'

defineProps<{ images: PublishImage[]; disabled: boolean; error: string; busy: boolean }>()
const emit = defineEmits<{
  add: [files: File[]]
  remove: [id: string]
  retry: [image: PublishImage]
  move: [from: number, to: number]
}>()
const input = ref<HTMLInputElement>()
const dragging = ref(false)
const draggedImage = ref<number | null>(null)
const previewUrl = ref('')

function selectFiles(event: Event): void {
  const target = event.target as HTMLInputElement
  emit('add', Array.from(target.files ?? []))
  target.value = ''
}

function dropFiles(event: DragEvent, disabled: boolean): void {
  dragging.value = false
  if (!disabled && draggedImage.value === null && event.dataTransfer?.files.length) {
    emit('add', Array.from(event.dataTransfer.files))
  }
}

function dropImage(index: number, event: DragEvent, disabled: boolean): void {
  if (draggedImage.value !== null) emit('move', draggedImage.value, index)
  else dropFiles(event, disabled)
  draggedImage.value = null
  dragging.value = false
}

function endDrag(): void {
  draggedImage.value = null
  dragging.value = false
}
</script>

<template>
  <section class="publish-panel image-panel" aria-labelledby="images-heading">
    <div class="section-heading">
      <div>
        <h2 id="images-heading">商品实拍图 <span>（选填，最多 12 张）</span></h2>
        <p>建议上传清晰实拍图。支持拖拽调整顺序，第一张将作为市场列表封面。</p>
      </div>
      <span class="image-count" role="status"
        >{{ images.length }} / {{ PUBLISH_LIMITS.images }}</span
      >
    </div>
    <div
      class="image-grid"
      :class="{ 'is-dragging': dragging && !disabled }"
      @dragover.prevent="dragging = true"
      @dragleave.self="dragging = false"
      @drop.prevent="dropFiles($event, disabled)"
    >
      <div
        v-for="(image, index) in images"
        :key="image.id"
        class="image-tile"
        :class="{ 'cover-tile': index === 0, 'failed-tile': image.status === 'error' }"
        :draggable="!busy"
        @dragstart="draggedImage = index"
        @dragend="endDrag"
        @dragover.prevent
        @drop.prevent.stop="dropImage(index, $event, disabled)"
      >
        <button
          class="image-preview"
          type="button"
          :aria-label="`预览图片 ${index + 1}`"
          @click="previewUrl = image.previewUrl"
        >
          <img :src="image.previewUrl" :alt="`商品实拍图 ${index + 1}：${image.file.name}`" />
        </button>
        <span v-if="index === 0" class="cover-badge">封面</span>
        <button
          type="button"
          class="remove-image"
          :disabled="busy"
          :aria-label="`删除图片 ${index + 1}`"
          @click="emit('remove', image.id)"
        >
          <CloseOutlined />
        </button>
        <div class="image-state">
          <template v-if="image.status === 'uploading'">
            <div class="upload-progress-label">
              <span>上传中</span><span>{{ image.progress }}%</span>
            </div>
            <Progress :percent="image.progress" :show-info="false" :stroke-width="3" />
          </template>
          <template v-else-if="image.status === 'error'">
            <Button
              type="text"
              size="small"
              :disabled="disabled"
              :title="image.error"
              @click="emit('retry', image)"
              ><ReloadOutlined />上传失败，重试</Button
            >
          </template>
          <template v-else><HolderOutlined /><span>已上传</span></template>
        </div>
        <div v-if="images.length > 1" class="reorder-actions">
          <button
            type="button"
            :disabled="busy || index === 0"
            :aria-label="`将图片 ${index + 1} 前移`"
            @click="emit('move', index, index - 1)"
          >
            <ArrowLeftOutlined />
          </button>
          <button
            type="button"
            :disabled="busy || index === images.length - 1"
            :aria-label="`将图片 ${index + 1} 后移`"
            @click="emit('move', index, index + 1)"
          >
            <ArrowRightOutlined />
          </button>
        </div>
      </div>
      <button
        v-if="images.length < PUBLISH_LIMITS.images"
        type="button"
        class="add-image"
        :disabled="disabled"
        :title="disabled ? '完成校园与实名认证后可上传图片' : '点击选择或拖入图片'"
        @click="input?.click()"
      >
        <PictureOutlined /><span>添加图片</span>
      </button>
      <input
        ref="input"
        class="file-input"
        type="file"
        multiple
        :accept="IMAGE_ACCEPT"
        :disabled="disabled"
        aria-label="选择商品实拍图"
        @change="selectFiles"
      />
    </div>
    <p class="image-help">支持 JPG、PNG、WebP，单张不超过 10 MB。建议拍摄外观、细节及配件。</p>
    <p v-if="error" class="image-error" role="alert">{{ error }}</p>
    <p
      v-for="image in images.filter((entry) => entry.status === 'error')"
      :key="image.id"
      class="image-error"
      role="alert"
    >
      {{ image.file.name }}：{{ image.error }}
    </p>
  </section>
  <Modal :open="!!previewUrl" title="实拍图预览" :footer="null" @cancel="previewUrl = ''">
    <img v-if="previewUrl" class="full-preview" :src="previewUrl" alt="商品实拍图放大预览" />
  </Modal>
</template>

<style scoped>
.image-panel {
  padding: 24px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}
h2 {
  font-size: 18px;
  font-weight: 600;
}
h2 span {
  font-size: 16px;
}
.section-heading p,
.image-help {
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.image-count {
  flex-shrink: 0;
  font: 12px var(--font-mono);
  color: var(--color-primary);
}
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 18px;
  border-radius: 10px;
}
.is-dragging {
  outline: 2px dashed var(--color-primary);
  outline-offset: 6px;
}
.image-tile,
.add-image {
  position: relative;
  width: 144px;
  height: 108px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  overflow: hidden;
}
.cover-tile {
  border: 2px solid var(--color-primary);
}
.failed-tile {
  border-color: var(--color-error);
}
.image-preview {
  display: block;
  padding: 0;
  border: 0;
  width: 100%;
  height: 100%;
  cursor: zoom-in;
  background: var(--color-surface-low);
}
.image-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cover-badge {
  position: absolute;
  top: 7px;
  left: 7px;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--color-primary);
  color: var(--color-surface);
  font-size: 11px;
}
.remove-image {
  position: absolute;
  top: 7px;
  right: 7px;
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border: 0;
  border-radius: 50%;
  background: var(--color-image-overlay);
  color: var(--color-surface);
  cursor: pointer;
}
.remove-image:hover {
  background: var(--color-error);
}
.image-state {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  padding: 4px 8px;
  color: var(--color-surface);
  background: var(--color-image-overlay);
  font-size: 10px;
  pointer-events: none;
}
.image-state .ant-btn {
  padding: 0;
  height: 22px;
  font-size: 11px;
  color: var(--color-surface);
  pointer-events: auto;
}
.upload-progress-label {
  display: flex;
  justify-content: space-between;
  width: 100%;
}
.image-state :deep(.ant-progress) {
  line-height: 0;
  margin: 3px 0 0;
}
.reorder-actions {
  position: absolute;
  top: 40px;
  right: 6px;
  display: flex;
  gap: 4px;
  opacity: 0;
}
.image-tile:hover .reorder-actions,
.image-tile:focus-within .reorder-actions {
  opacity: 1;
}
.reorder-actions button {
  width: 25px;
  height: 25px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: var(--color-surface);
  background: var(--color-image-overlay);
  cursor: pointer;
}
.reorder-actions button:disabled {
  opacity: 0.4;
  cursor: default;
}
.add-image {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 9px;
  border: 1px dashed var(--color-border);
  color: var(--color-primary);
  background: var(--color-surface-low);
  cursor: pointer;
}
.add-image .anticon {
  font-size: 23px;
}
.add-image span:last-child {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.add-image:disabled {
  cursor: not-allowed;
}
.add-image:hover:not(:disabled) {
  border-color: var(--color-primary);
  background: var(--color-primary-surface);
}
.image-grid input.file-input {
  display: none;
}
.image-error {
  margin-top: 8px;
  color: var(--color-error);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.full-preview {
  display: block;
  width: 100%;
  max-height: 70dvh;
  object-fit: contain;
  margin-top: 16px;
}
@media (max-width: 767px) {
  .image-panel {
    padding: 18px 16px;
  }
  .section-heading {
    align-items: flex-start;
  }
  h2 {
    font-size: 16px;
  }
  h2 span {
    font-size: 14px;
  }
  .image-grid {
    gap: 10px;
  }
  .image-tile,
  .add-image {
    width: 128px;
    height: 96px;
  }
  .reorder-actions {
    opacity: 1;
  }
}
</style>
