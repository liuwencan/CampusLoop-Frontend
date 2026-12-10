<script setup lang="ts">
import { computed, ref } from 'vue'
import { Alert, Avatar, Badge, Button, Empty, Spin } from 'ant-design-vue'
import { ReloadOutlined } from '@ant-design/icons-vue'
import type { ChatConversation } from '@/modules/messages/types/chat.types'
import { messagePreview } from '@/modules/messages/model/chat.mapper'

const props = defineProps<{
  conversations: ChatConversation[]
  selectedId?: string
  unreadCount: number
  loading: boolean
  hasMore: boolean
  failure: string
}>()
const emit = defineEmits<{ select: [id: string]; refresh: []; loadMore: [] }>()
const unreadOnly = ref(false)
const filtered = computed(() =>
  props.conversations.filter((item) => !unreadOnly.value || item.unread > 0),
)
</script>

<template>
  <aside class="conversation-list" aria-label="历史会话">
    <div class="list-heading">
      <div>
        <h1>消息</h1>
        <Badge :count="unreadCount" :overflow-count="99" />
      </div>
      <Button
        type="text"
        size="small"
        :loading="loading"
        aria-label="刷新会话"
        title="刷新会话"
        @click="emit('refresh')"
        ><ReloadOutlined
      /></Button>
    </div>
    <div class="list-controls">
      <div class="conversation-filters" role="group" aria-label="会话筛选">
        <button
          type="button"
          :class="{ active: !unreadOnly }"
          :aria-pressed="!unreadOnly"
          @click="unreadOnly = false"
        >
          全部消息
        </button>
        <button
          type="button"
          :class="{ active: unreadOnly }"
          :aria-pressed="unreadOnly"
          @click="unreadOnly = true"
        >
          未读<span v-if="unreadCount">{{ unreadCount }}</span>
        </button>
      </div>
    </div>
    <div class="conversation-scroll">
      <Alert v-if="failure" :message="failure" type="error" show-icon />
      <Spin v-if="loading && !conversations.length" class="list-spinner" />
      <button
        v-for="conversation in filtered"
        :key="conversation.id"
        type="button"
        class="conversation"
        :class="{ selected: selectedId === conversation.id }"
        :aria-current="selectedId === conversation.id ? 'true' : undefined"
        @click="emit('select', conversation.id)"
      >
        <Badge :count="conversation.unread" :overflow-count="99" :offset="[-2, 2]">
          <Avatar
            :size="46"
            class="contact-avatar"
            :class="`avatar-tone-${conversation.peerId % 3}`"
            :src="conversation.peerAvatar || undefined"
            >{{ conversation.peerName.slice(0, 1) }}</Avatar
          >
        </Badge>
        <span class="conversation-copy">
          <span class="conversation-title"
            ><strong>{{ conversation.peerName }}</strong
            ><time>{{ conversation.updatedAt }}</time></span
          >
          <span class="last-message">{{ messagePreview(conversation.lastMessage) }}</span>
        </span>
        <img
          v-if="conversation.product?.image"
          class="product-thumbnail"
          :src="conversation.product.image"
          alt=""
        />
      </button>
      <Empty
        v-if="!filtered.length && !loading && !failure"
        :image="Empty.PRESENTED_IMAGE_SIMPLE"
        :description="unreadOnly ? '暂无未读消息' : '还没有会话，从商品详情与卖家聊聊吧'"
      />
      <Button
        v-if="hasMore"
        class="load-more"
        type="text"
        block
        :loading="loading"
        @click="emit('loadMore')"
        >加载更多会话</Button
      >
    </div>
    <div class="list-footer"><span class="connection-dot" />让每一次沟通，都离好物更近一点</div>
  </aside>
</template>

<style scoped>
.conversation-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 22px 12px;
}
.list-heading > div {
  display: flex;
  align-items: center;
  gap: 10px;
}
h1 {
  font-size: 23px;
  letter-spacing: -0.5px;
  line-height: 1.4;
}
.list-heading :deep(.ant-badge-count) {
  background: var(--color-primary);
  box-shadow: none;
}
.list-controls {
  padding: 0 18px;
}
.conversation-filters {
  display: flex;
  gap: 22px;
  height: 45px;
  border-bottom: 1px solid var(--color-border-soft);
}
.conversation-filters button {
  position: relative;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  cursor: pointer;
}
.conversation-filters .active {
  color: var(--color-primary);
  font-weight: 600;
}
.conversation-filters .active::after {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  border-radius: 3px;
  background: var(--color-primary);
  content: '';
}
.conversation-filters span {
  margin-left: 6px;
  font-size: 10px;
}
.conversation-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 9px;
}
.list-spinner {
  display: block;
  padding: 24px;
}
.load-more {
  margin-top: 12px;
}
.conversation {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 17px 12px;
  margin-bottom: 3px;
  text-align: left;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
  transition: background 150ms;
}
.conversation:hover {
  background: var(--color-surface-low);
}
.conversation.selected {
  background: var(--color-primary-surface);
}
.contact-avatar {
  background: var(--color-primary-surface);
  color: var(--color-primary);
  font-size: 19px;
}
.avatar-tone-1 {
  background: var(--color-success-surface);
  color: var(--color-success-text);
}
.avatar-tone-2 {
  background: var(--color-warning-surface);
  color: var(--color-warning-text);
}
.conversation-copy {
  flex: 1;
  min-width: 0;
}
.conversation-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  justify-content: space-between;
}
.conversation-title strong {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
time {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--color-text-secondary);
  opacity: 0.8;
}
.last-message {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text-secondary);
}
.last-message {
  margin-top: 5px;
  font-size: 12px;
}
.product-thumbnail {
  width: 39px;
  height: 39px;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 7px;
}
.list-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px 10px;
  border-top: 1px solid var(--color-border-soft);
  color: var(--color-text-secondary);
  font-size: 10px;
}
.connection-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-primary);
}
@media (max-width: 1100px) and (min-width: 768px) {
  .product-thumbnail {
    display: none;
  }
  .conversation {
    padding-inline: 9px;
  }
}
</style>
