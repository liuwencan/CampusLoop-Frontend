<script setup lang="ts">
import { ref, watch } from 'vue'
import { Button } from 'ant-design-vue'
import {
  CheckCircleFilled,
  CloseCircleFilled,
  ExclamationCircleFilled,
  InfoCircleFilled,
  PictureOutlined,
  RightOutlined,
} from '@ant-design/icons-vue'
import type { ChatNotice, NoticeAction } from '../types/chat.types'
import { useNoticeDeadline } from '../composables/useNoticeDeadline'

const props = defineProps<{
  notice: ChatNotice
  text: string
  preview: boolean
  loading?: boolean
}>()
const emit = defineEmits<{ open: [action: NoticeAction] }>()
const icons = {
  SUCCESS: CheckCircleFilled,
  ERROR: CloseCircleFilled,
  WARNING: ExclamationCircleFilled,
  INFO: InfoCircleFilled,
}
const imageFailed = ref(false)
watch(
  () => props.notice.item?.image,
  () => {
    imageFailed.value = false
  },
)
const { deadlineText, countdown, expired } = useNoticeDeadline(
  () => props.notice.deadline,
  () =>
    !props.preview && props.notice.action?.type === 'VIEW_ORDER'
      ? props.notice.action.targetId
      : undefined,
)
</script>

<template>
  <section class="notice-card" :class="notice.level">
    <h3>
      <component :is="icons[notice.level]" />{{ notice.title }}<small v-if="preview">预览</small>
    </h3>
    <p v-if="text" class="body">{{ text }}</p>
    <div v-if="notice.item" class="snapshot">
      <img
        v-if="notice.item.image && !imageFailed"
        :src="notice.item.image"
        alt=""
        loading="lazy"
        @error="imageFailed = true"
      />
      <span v-else class="placeholder"><PictureOutlined aria-label="暂无商品图片" /></span>
      <strong>{{ notice.item.title }}</strong><b v-if="notice.item.price">{{
        notice.item.price
      }}</b>
    </div>
    <div v-if="notice.orderNo" class="field"><span>订单编号</span>{{ notice.orderNo }}</div>
    <div v-if="notice.amount" class="field">
      <span>{{ notice.refund ? '退款金额' : '订单金额' }}</span>{{ notice.amount }}
    </div>
    <div v-if="deadlineText" class="field"><span>付款截止（北京时间）</span>{{ deadlineText }}</div>
    <strong v-if="deadlineText && !preview" class="countdown">{{ countdown }}</strong>
    <div v-if="notice.reportResult" class="field">
      <span>处理结果</span>{{ notice.reportResult }}
    </div>
    <p v-if="notice.reason" class="reason">
      <strong>{{ notice.reportResult ? '处理说明' : '原因' }}</strong>{{ notice.reason }}
    </p>
    <Button
      v-if="!preview && notice.action"
      type="link"
      class="notice-action"
      :loading="loading"
      @click="emit('open', notice.action)"
    >
      <span>{{ expired ? '查看订单' : notice.action.text }}</span><RightOutlined />
    </Button>
  </section>
</template>

<style scoped>
.notice-card {
  --accent: var(--color-primary);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  width: 100%;
  padding: 16px 18px;
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  border-radius: 0 14px 14px;
  box-shadow: 0 2px 10px var(--color-card-shadow);
  font-size: 13px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.SUCCESS {
  --accent: var(--color-success);
}
.WARNING {
  --accent: var(--color-warning);
}
.ERROR {
  --accent: var(--color-error);
}
h3,
.snapshot,
.field,
.notice-action {
  display: flex;
  align-items: center;
  gap: 9px;
}
h3 {
  font-size: 15px;
  line-height: 1.5;
}
h3 .anticon,
.countdown {
  color: var(--accent);
}
h3 small {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--color-text-secondary);
}
.body,
.reason {
  white-space: pre-wrap;
  color: var(--color-text-secondary);
}
.snapshot img,
.placeholder {
  width: 44px;
  height: 44px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
}
.placeholder {
  display: grid;
  place-items: center;
  font-size: 19px;
  border: 1px solid var(--color-border-soft);
  color: var(--color-text-secondary);
}
.snapshot b {
  margin-left: auto;
}
.field {
  flex-wrap: wrap;
  gap: 2px 10px;
  font-size: 12px;
  justify-content: space-between;
}
.field span {
  color: var(--color-text-secondary);
}
.reason strong {
  margin-right: 10px;
  color: var(--color-text);
}
.notice-action {
  justify-content: space-between;
  height: auto;
  padding: 11px 0 0;
  border-top: 1px solid var(--color-border-soft);
  border-radius: 0;
  font-size: 13px;
  white-space: normal;
}
@media (max-width: 767px) {
  .notice-card {
    padding: 13px;
  }
  .snapshot {
    flex-wrap: wrap;
  }
  .snapshot strong {
    flex: 1 1 80px;
  }
}
</style>
