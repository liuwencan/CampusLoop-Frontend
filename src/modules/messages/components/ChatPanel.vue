<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Alert, Avatar, Button, Image, Spin } from 'ant-design-vue'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import ChatComposer from '@/modules/messages/components/ChatComposer.vue'
import ChatProductCard from '@/modules/messages/components/ChatProductCard.vue'
import ChatNoticeCard from './ChatNoticeCard.vue'
import type { ChatConversation, NoticeAction } from '@/modules/messages/types/chat.types'

const props = defineProps<{
  conversation: ChatConversation
  draft: string
  selfName: string
  selfAvatar: string
  loading: boolean
  failure: string
  uploading: boolean
  connectionLabel: string
  openingNotice?: NoticeAction | null
}>()
const emit = defineEmits<{
  back: []
  'update:draft': [value: string]
  send: []
  shareProduct: []
  loadOlder: []
  retry: [clientMessageId: string]
  reload: []
  visible: [messageId: number]
  image: [file: File]
  openNotice: [action: NoticeAction]
}>()
const historyElement = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | undefined
let oldestId: string | undefined
let newestId: string | undefined
let previousHeight = 0
let previousTop = 0
let nearBottom = true
function recordVisible(): void {
  if (document.visibilityState !== 'visible') return
  const element = historyElement.value
  if (!element || !element.getClientRects().length) return
  const area = element.getBoundingClientRect()
  let boundary = 0
  for (const row of element.querySelectorAll<HTMLElement>('[data-message-id]')) {
    const bounds = row.getBoundingClientRect()
    if (bounds.bottom > area.top && bounds.top < area.bottom)
      boundary = Math.max(boundary, Number(row.dataset.messageId))
  }
  if (boundary) emit('visible', boundary)
}
function handleScroll(): void {
  const element = historyElement.value
  if (element) nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 60
  recordVisible()
}
function loadOlder(): void {
  const element = historyElement.value
  previousHeight = element?.scrollHeight || 0
  previousTop = element?.scrollTop || 0
  emit('loadOlder')
}
onMounted(() => {
  document.addEventListener('visibilitychange', recordVisible)
  observer = new IntersectionObserver(recordVisible, { root: historyElement.value, threshold: 0.5 })
  void nextTick(recordVisible)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  document.removeEventListener('visibilitychange', recordVisible)
})
watch(
  () => props.conversation.messages.map((item) => `${item.id}:${item.delivery}`).join('|'),
  async () => {
    await nextTick()
    const element = historyElement.value
    if (!element) return
    const first = props.conversation.messages[0]?.id
    const last = props.conversation.messages.at(-1)
    if (previousHeight && first !== oldestId) {
      element.scrollTop = previousTop + element.scrollHeight - previousHeight
      previousHeight = 0
    } else if (!newestId || (last?.id !== newestId && (nearBottom || last?.sender === 'self')))
      element.scrollTop = element.scrollHeight
    oldestId = first
    newestId = last?.id
    observer?.disconnect()
    element.querySelectorAll('[data-message-id]').forEach((row) => observer?.observe(row))
    recordVisible()
  },
  { immediate: true },
)
</script>

<template>
  <section class="chat-panel" :aria-label="`与${conversation.peerName}的对话`">
    <header class="chat-heading">
      <Button type="text" class="mobile-back" aria-label="返回会话列表" @click="emit('back')"
        ><ArrowLeftOutlined
      /></Button>
      <Avatar :size="42" class="seller-avatar" :src="conversation.peerAvatar || undefined">{{
        conversation.peerName.slice(0, 1)
      }}</Avatar>
      <div class="seller-heading">
        <div>
          <h2>{{ conversation.peerName }}</h2>
        </div>
      </div>
      <span class="conversation-label">{{ connectionLabel }}</span>
    </header>
    <div v-if="!conversation.isSystem && conversation.product" class="pinned-product">
      <ChatProductCard :product="conversation.product" />
    </div>
    <div
      ref="historyElement"
      class="message-history"
      role="log"
      aria-label="聊天记录"
      aria-live="polite"
      aria-relevant="additions"
      @scroll="handleScroll"
    >
      <Alert v-if="failure" :message="failure" type="error" show-icon
        ><template #action
          ><Button size="small" @click="emit('reload')">重试</Button></template
        ></Alert
      >
      <Button v-if="conversation.hasMore" block type="text" :loading="loading" @click="loadOlder"
        >加载更早消息</Button
      >
      <Spin v-if="loading && !conversation.messages.length" class="history-spinner" />
      <div v-if="!loading && !failure && !conversation.messages.length" class="new-conversation">
        <p v-if="conversation.isSystem">暂无系统通知</p>
        <template v-else>
          <span class="hello">👋</span><strong>好物，从一句“你好”开始</strong>
          <p>
            <template v-if="conversation.product"
              >正在咨询「{{ conversation.product.title }}」<br /></template
            >和同学聊聊成色、价格或面交时间吧
          </p>
        </template>
      </div>
      <article
        v-for="item in conversation.messages"
        :key="item.id"
        class="message-row"
        :class="{ outgoing: item.sender === 'self' }"
        :data-message-id="item.sender === 'seller' && !item.readAt ? item.serverId : undefined"
      >
        <Avatar
          :size="34"
          :class="item.sender === 'self' ? 'self-avatar' : 'seller-avatar'"
          :src="(item.sender === 'self' ? selfAvatar : conversation.peerAvatar) || undefined"
          >{{
            item.sender === 'self' ? selfName.slice(0, 1) : conversation.peerName.slice(0, 1)
          }}</Avatar
        >
        <div class="message-content" :class="{ 'notice-content': item.notice }">
          <div class="message-meta">
            <span>{{ item.sender === 'self' ? '我' : conversation.peerName }}</span><time>{{
              item.time
            }}</time>
          </div>
          <ChatNoticeCard
            v-if="item.notice"
            :notice="item.notice"
            :text="item.text"
            :preview="!item.serverId"
            :loading="!!openingNotice && openingNotice === item.notice.action"
            @open="emit('openNotice', $event)"
          />
          <ChatProductCard v-else-if="item.product" :product="item.product" compact />
          <Image
            v-if="item.type === 'IMAGE' && item.image"
            :src="item.image"
            alt="聊天图片"
            :width="200"
          />
          <p v-if="!item.notice && item.text" class="message-bubble">{{ item.text }}</p>
          <span v-if="item.sender === 'self'" class="delivery-state">
            <template v-if="item.delivery === 'failed'"
              ><span>{{ item.failure || '发送失败' }}</span
              ><Button type="link" size="small" @click="emit('retry', item.clientMessageId)"
                >重试</Button
              ></template
            >
            <template v-else>{{
              item.delivery === 'sending' ? '发送中' : item.readAt ? '已读' : '已发送'
            }}</template>
          </span>
        </div>
      </article>
    </div>
    <ChatComposer
      v-if="!conversation.isSystem"
      :draft="draft"
      :can-share-product="!!conversation.product?.available"
      :disabled="!conversation.initialized"
      :uploading="uploading"
      @update:draft="emit('update:draft', $event)"
      @send="emit('send')"
      @share-product="emit('shareProduct')"
      @image="emit('image', $event)"
    />
    <div v-else class="read-only">系统通知暂不支持回复</div>
  </section>
</template>

<style scoped>
.chat-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--color-surface);
}
.history-spinner {
  display: block;
  padding: 24px;
}
.delivery-state {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.delivery-state .ant-btn {
  height: 20px;
  font-size: 10px;
}
.chat-heading {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 76px;
  flex-shrink: 0;
  padding: 12px 26px;
  border-bottom: 1px solid var(--color-border-soft);
}
.seller-avatar {
  flex-shrink: 0;
  background: var(--color-primary-surface);
  color: var(--color-primary);
}
.self-avatar {
  flex-shrink: 0;
  background: var(--color-primary);
  color: var(--color-surface);
}
.seller-heading {
  min-width: 0;
}
.seller-heading > div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
h2 {
  max-width: 250px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 600;
}
.verified-tag {
  margin: 0;
  padding: 0 6px;
  background: var(--color-success-surface);
  border: 0;
  border-radius: 4px;
  color: var(--color-success-text);
  font-size: 9px;
  line-height: 19px;
}
.verified-tag .anticon {
  margin-right: 3px;
}
.seller-heading > span {
  display: block;
  margin-top: 3px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.conversation-label {
  margin-left: auto;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.pinned-product {
  padding: 10px 26px;
  flex-shrink: 0;
}
.message-history {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 20px 27px 24px;
  background: var(--color-surface);
}
.message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 19px;
}
.message-row:last-child {
  margin-bottom: 0;
}
.message-content {
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  gap: 6px;
  max-width: min(76%, 490px);
  min-width: 0;
}
.message-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.message-content.notice-content {
  width: 440px;
  max-width: calc(100% - 44px);
}
.read-only {
  padding: 13px;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 12px;
  border-top: 1px solid var(--color-border-soft);
}
.message-meta time {
  opacity: 0.7;
  font-size: 9px;
}
.message-bubble {
  width: fit-content;
  padding: 11px 15px;
  border: 1px solid var(--color-border-soft);
  border-radius: 0 11px 11px;
  background: var(--color-surface);
  font-size: 13px;
  line-height: 1.9;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.outgoing {
  flex-direction: row-reverse;
}
.outgoing .message-content {
  align-items: flex-end;
}
.outgoing .message-meta {
  flex-direction: row-reverse;
}
.outgoing .message-bubble {
  border-color: var(--color-primary);
  border-radius: 11px 0 11px 11px;
  background: var(--color-primary);
  color: var(--color-surface);
}
.new-conversation {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  gap: 10px;
  text-align: center;
}
.hello {
  font-size: 34px;
}
.new-conversation strong {
  font-size: 15px;
  font-weight: 500;
}
.new-conversation p {
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.9;
}
.mobile-back {
  display: none;
}
@media (max-width: 767px) {
  .chat-heading {
    min-height: 76px;
    gap: 8px;
    padding: 12px;
  }
  .mobile-back {
    display: inline-flex;
    padding-inline: 6px;
  }
  .seller-heading h2 {
    max-width: 150px;
    font-size: 14px;
  }
  .conversation-label {
    display: none;
  }
  .pinned-product {
    padding: 10px 14px;
  }
  .message-history {
    padding: 17px 14px;
  }
  .message-content {
    max-width: 78%;
  }
  .message-bubble {
    font-size: 12px;
  }
}
</style>
