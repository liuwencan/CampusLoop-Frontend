<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Alert, Button, Empty, Spin, Modal, Descriptions, DescriptionsItem } from 'ant-design-vue'
import { ArrowLeftOutlined } from '@ant-design/icons-vue'
import { IdentityVerificationDialog, useAuthStore, type VerificationStatus } from '@/modules/auth'
import { MarketUserMenu, MyListingCard } from '@/modules/market'
import { useNoticeActions } from '../composables/useNoticeActions'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { itemImageUrl } from '@/shared/utils/item-image'
import ConversationList from '@/modules/messages/components/ConversationList.vue'
import ChatPanel from '@/modules/messages/components/ChatPanel.vue'
import { useChatStore } from '@/modules/messages/stores/chat.store'
import { useChatImageUpload } from '@/modules/messages/composables/useChatImageUpload'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const selfAvatar = computed(() => itemImageUrl(auth.user?.avatarUrl || ''))
const chat = useChatStore()
const imageUpload = useChatImageUpload()
const { verification, listing, report, opening, openNotice } = useNoticeActions()
const routeId = computed(() =>
  typeof route.params.conversationId === 'string' ? route.params.conversationId : '',
)
const selected = computed(() => {
  const conversation = chat.conversations.find((item) => item.id === routeId.value)
  if (!conversation?.isSystem) return conversation
  const previews = chat.noticePreviews.filter((entry) => entry.conversationId === conversation.id)
  if (!previews.length) return conversation
  return {
    ...conversation,
    messages: [...conversation.messages, ...previews.map((entry) => entry.message)],
  }
})
const otherPreview = computed(
  () =>
    chat.noticePreviews
      .filter((entry) => !selected.value?.isSystem || entry.conversationId !== selected.value.id)
      .at(-1)?.message,
)
const connectionLabel = computed(() =>
  selected.value?.isSystem
    ? '系统通知'
    : chat.connection === 'connected'
      ? '商品咨询'
      : chat.connection === 'connecting'
        ? '正在连接…'
        : '连接恢复中，可继续发送消息',
)
const drafts = reactive<Record<string, string>>({})
const draft = computed({
  get: () => (selected.value ? (drafts[selected.value.id] ?? '') : ''),
  set: (value: string) => {
    if (selected.value) drafts[selected.value.id] = value
  },
})
watch(
  routeId,
  (id) => {
    if (id) void chat.loadConversation(id)
  },
  { immediate: true },
)
watch(
  () => auth.user?.id,
  () => {
    for (const key of Object.keys(drafts)) delete drafts[key]
  },
)
function updateVerification(kind: 'campus' | 'real', status: VerificationStatus): void {
  if (auth.user) auth.user[kind === 'campus' ? 'campusVerification' : 'realVerification'] = status
}
function selectConversation(id: string): void {
  void router.push({ name: ROUTE_NAMES.messages, params: { conversationId: id } })
}
function backToList(): void {
  void router.push({ name: ROUTE_NAMES.messages })
}
function send(): void {
  if (selected.value && chat.send(selected.value.id, { type: 'TEXT', text: draft.value }))
    draft.value = ''
}
function shareProduct(): void {
  if (selected.value) chat.send(selected.value.id, { type: 'ITEM' })
}
let readTimer: ReturnType<typeof setTimeout> | undefined
function markVisible(messageId: number): void {
  clearTimeout(readTimer)
  const id = routeId.value
  readTimer = setTimeout(() => {
    if (routeId.value === id && document.visibilityState === 'visible')
      void chat.markVisibleRead(id, messageId)
  }, 250)
}
onMounted(() => {
  chat.messageCenterOpen = true
  void chat.refreshList()
})
onBeforeUnmount(() => {
  clearTimeout(readTimer)
  chat.messageCenterOpen = false
})
</script>

<template>
  <div class="messages-page">
    <a class="skip-link" href="#message-workspace">跳到消息中心</a>
    <header class="messages-header">
      <div class="header-inner">
        <RouterLink class="brand-link" :to="{ name: ROUTE_NAMES.market }" aria-label="循物市场首页"
          ><BrandMark compact hide-tagline
        /></RouterLink>
        <div class="header-divider" />
        <span class="header-title">消息中心</span>
        <nav aria-label="页面导航">
          <RouterLink :to="{ name: ROUTE_NAMES.market }"
            ><ArrowLeftOutlined /><span>返回市场</span></RouterLink
          ><MarketUserMenu />
        </nav>
      </div>
    </header>
    <main class="messages-main">
      <Alert
        v-if="otherPreview"
        class="notice-preview"
        show-icon
        type="info"
        :message="otherPreview.notice?.title"
        :description="otherPreview.text"
      />
      <div
        id="message-workspace"
        class="message-workspace"
        :class="{ 'mobile-chat-open': !!routeId }"
        tabindex="-1"
      >
        <ConversationList
          :conversations="chat.conversations"
          :selected-id="selected?.id"
          :unread-count="chat.unreadCount"
          :loading="chat.loading"
          :has-more="chat.hasMoreConversations"
          :failure="chat.listError"
          @select="selectConversation"
          @refresh="chat.refreshList()"
          @load-more="chat.refreshList(true)"
        />
        <ChatPanel
          v-if="selected"
          :key="selected.id"
          v-model:draft="draft"
          :conversation="selected"
          :self-name="auth.user?.displayName || '我'"
          :self-avatar="selfAvatar"
          :loading="!!chat.loadingMessages[routeId]"
          :failure="chat.messageErrors[routeId] || ''"
          :uploading="imageUpload.uploading.value"
          :connection-label="connectionLabel"
          :opening-notice="opening"
          @open-notice="openNotice"
          @back="backToList"
          @send="send"
          @share-product="shareProduct"
          @retry="chat.retry"
          @reload="chat.loadConversation(routeId)"
          @load-older="chat.loadOlder(routeId)"
          @visible="markVisible"
          @image="imageUpload.upload(routeId, $event)"
        />
        <section v-else class="empty-chat">
          <Spin v-if="chat.loadingMessages[routeId]" />
          <Alert
            v-else-if="chat.messageErrors[routeId]"
            :message="chat.messageErrors[routeId]"
            type="error"
            show-icon
            ><template #action
              ><Button @click="chat.loadConversation(routeId)">重试</Button></template
            ></Alert
          >
          <Empty v-else description="选择一个会话，继续和同学聊聊吧" />
          <Button v-if="routeId" @click="backToList">返回会话列表</Button>
        </section>
      </div>
      <Alert
        v-if="chat.actionError"
        :message="chat.actionError"
        type="error"
        closable
        @close="chat.actionError = ''"
      />
      <Alert
        v-if="imageUpload.failure.value"
        :message="imageUpload.failure.value"
        type="error"
        closable
        @close="imageUpload.failure.value = ''"
      />
    </main>
    <IdentityVerificationDialog
      v-if="verification"
      :kind="verification"
      @close="verification = null"
      @status="updateVerification"
    />
    <Modal
      v-if="listing"
      open
      title="我的商品"
      :footer="null"
      :width="680"
      @cancel="listing = null"
    >
      <MyListingCard :item="listing" :demo="false" :busy="false" read-only />
      <p v-if="listing.description" class="listing-description">{{ listing.description }}</p>
    </Modal>
    <Modal v-if="report" open title="举报详情" :footer="null" @cancel="report = null">
      <Descriptions :column="1" size="small">
        <DescriptionsItem label="举报编号">#{{ report.id }}</DescriptionsItem>
        <DescriptionsItem label="举报对象">{{ report.target }}</DescriptionsItem>
        <DescriptionsItem label="举报原因">{{ report.reason }}</DescriptionsItem>
        <DescriptionsItem label="提交时间">{{ report.submitted }}</DescriptionsItem>
        <DescriptionsItem label="处理状态">{{ report.state.label }}</DescriptionsItem>
        <DescriptionsItem v-if="report.handled" label="处理时间">{{
          report.handled
        }}</DescriptionsItem>
        <DescriptionsItem label="处理意见">{{ report.result }}</DescriptionsItem>
      </Descriptions>
    </Modal>
  </div>
</template>

<style scoped>
.notice-preview {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  width: min(440px, 92vw);
  max-height: 25vh;
  overflow: auto;
  overflow-wrap: anywhere;
  box-shadow: 0 6px 20px var(--color-card-shadow);
}
.listing-description {
  margin-top: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.messages-page {
  --header-height: 68px;
  --main-padding: 12px;
  min-height: 100dvh;
  background: var(--color-background);
}
.messages-header {
  border-bottom: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.header-inner {
  display: flex;
  align-items: center;
  gap: 22px;
  width: min(1560px, calc(100% - 48px));
  min-height: var(--header-height);
  margin: 0 auto;
}
.brand-link {
  color: var(--color-text);
  text-decoration: none;
}
.header-divider {
  height: 23px;
  width: 1px;
  background: var(--color-border);
}
.header-title {
  color: var(--color-text-secondary);
  font-size: 14px;
}
.header-inner nav {
  display: flex;
  align-items: center;
  gap: 25px;
  margin-left: auto;
}
.header-inner nav > a {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--color-text-secondary);
  font-size: 12px;
  text-decoration: none;
}
.header-inner nav > a:hover {
  color: var(--color-primary);
}
.messages-main {
  width: min(1360px, calc(100% - 64px));
  margin: auto;
  padding: var(--main-padding) 0;
}
.message-workspace {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  height: clamp(590px, calc(100dvh - var(--header-height) - 1px - 2 * var(--main-padding)), 900px);
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  box-shadow: 0 8px 40px var(--color-card-shadow);
}
.empty-chat {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 16px;
  padding: 30px;
}
.skip-link {
  position: fixed;
  top: -100px;
  left: 16px;
  z-index: 100;
  padding: 8px 16px;
  background: var(--color-surface);
}
.skip-link:focus {
  top: 8px;
}
@media (max-width: 1100px) and (min-width: 768px) {
  .message-workspace {
    grid-template-columns: 275px minmax(0, 1fr);
  }
  .messages-main {
    width: calc(100% - 40px);
  }
}
@media (max-width: 767px) {
  .messages-page {
    --header-height: 60px;
    --main-padding: 0px;
  }
  .header-inner {
    width: calc(100% - 32px);
    gap: 12px;
  }
  .header-inner nav {
    gap: 12px;
  }
  .header-divider,
  .header-title,
  .header-inner nav > a span {
    display: none;
  }
  .messages-main {
    width: 100%;
  }
  .message-workspace {
    display: flex;
    height: calc(100dvh - var(--header-height) - 1px);
    min-height: 0;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  .message-workspace > :deep(.conversation-list) {
    width: 100%;
  }
  .message-workspace > :deep(.chat-panel),
  .empty-chat {
    display: none;
  }
  .mobile-chat-open > :deep(.conversation-list) {
    display: none;
  }
  .mobile-chat-open > :deep(.chat-panel),
  .mobile-chat-open > .empty-chat {
    display: flex;
    width: 100%;
  }
}
</style>
