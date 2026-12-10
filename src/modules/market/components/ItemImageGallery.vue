<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Button } from 'ant-design-vue'
import { LeftOutlined, RightOutlined, PictureOutlined } from '@ant-design/icons-vue'

const props = defineProps<{ images: { url: string; label: string }[]; title: string }>()
const active = ref(0)
const failed = ref<string[]>([])
const current = computed(() => props.images[active.value])
watch(
  () => props.images,
  () => {
    active.value = 0
    failed.value = []
  },
)
function move(delta: number): void {
  if (props.images.length)
    active.value = (active.value + delta + props.images.length) % props.images.length
}
</script>

<template>
  <section
    class="image-gallery"
    :class="{ 'has-thumbnails': images.length > 1 }"
    aria-label="商品图片"
    @keydown.left.prevent="move(-1)"
    @keydown.right.prevent="move(1)"
  >
    <div class="main-image" tabindex="0" aria-label="商品图片，使用左右方向键切换">
      <img
        v-if="current?.url && !failed.includes(current.url)"
        :src="current.url"
        :alt="`${title} ${current.label}`"
        @error="failed.push(current.url)"
      />
      <div v-else class="image-fallback"><PictureOutlined /><span>暂无可查看的商品图片</span></div>
      <template v-if="images.length > 1">
        <Button
          class="gallery-arrow previous"
          shape="circle"
          aria-label="上一张图片"
          @click="move(-1)"
          ><LeftOutlined
        /></Button>
        <Button class="gallery-arrow next" shape="circle" aria-label="下一张图片" @click="move(1)"
          ><RightOutlined
        /></Button>
      </template>
      <span v-if="images.length" class="image-counter" aria-live="polite"
        >{{ active + 1 }} / {{ images.length }}</span
      >
    </div>
    <div v-if="images.length > 1" class="thumbnails" aria-label="选择商品图片">
      <button
        v-for="(entry, index) in images"
        :key="index"
        :class="{ selected: index === active }"
        :aria-label="`查看${entry.label}`"
        :aria-pressed="index === active"
        @click="active = index"
      >
        <img
          v-if="entry.url && !failed.includes(entry.url)"
          :src="entry.url"
          :alt="entry.label"
          @error="failed.push(entry.url)"
        />
        <span v-else class="thumbnail-fallback"><PictureOutlined />{{ entry.label }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.image-gallery {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
}
.image-gallery.has-thumbnails {
  grid-template-columns: minmax(0, 1fr) minmax(0, 3fr);
}
.main-image {
  grid-column: -2 / -1;
  grid-row: 1;
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface-low);
}
.main-image > img,
.thumbnails img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.main-image > img {
  object-fit: contain;
}
.image-fallback {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.image-fallback .anticon {
  font-size: 36px;
}
.gallery-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  color: var(--color-primary);
  background: var(--color-overlay-surface);
  border-color: var(--color-border-soft);
  box-shadow: none;
}
.previous {
  left: 12px;
}
.next {
  right: 12px;
}
.image-counter {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 3px 12px;
  border-radius: 20px;
  background: var(--color-image-overlay);
  color: var(--color-surface);
  font: 500 13px/22px var(--font-mono);
}
.thumbnails {
  grid-column: 1;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow-y: auto;
  contain: size;
}
.thumbnails button {
  flex-shrink: 0;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  padding: 0;
  border: 1px solid var(--color-feature-border);
  border-radius: 12px;
  background: var(--color-surface-low);
  cursor: pointer;
  opacity: 0.75;
}
.thumbnails button.selected {
  border: 2px solid var(--color-primary);
  opacity: 1;
}
.thumbnails button:hover {
  opacity: 1;
}
.thumbnail-fallback {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
@media (min-width: 951px) {
  .image-gallery {
    min-height: clamp(480px, 35vw, 656px);
  }
  .main-image {
    min-height: 0;
    aspect-ratio: auto;
  }
  .main-image > img {
    position: absolute;
    inset: 0;
  }
}
@media (max-width: 767px) {
  .image-gallery.has-thumbnails {
    grid-template-columns: minmax(0, 1fr);
  }
  .main-image {
    aspect-ratio: 4 / 3;
  }
  .thumbnails {
    grid-row: 2;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: calc((100% - 36px) / 4);
    overflow-x: auto;
    contain: none;
  }
}
</style>
