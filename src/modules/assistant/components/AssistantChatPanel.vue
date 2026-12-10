<script setup lang="ts">
import { computed, nextTick, ref, toRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Alert, Button, Empty, Input, Popconfirm, Spin } from 'ant-design-vue'
import { useAuthStore } from '@/modules/auth'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  ArrowUpOutlined,
  CloseOutlined,
  DeleteOutlined,
  HistoryOutlined,
  MessageOutlined,
  PlusOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  ShoppingOutlined,
  UserOutlined,
} from '@ant-design/icons-vue'
import { ASSISTANT_INPUT_LIMIT, ASSISTANT_QUESTIONS } from '@/modules/assistant/constants/assistant'
import { useAssistantConversations } from '@/modules/assistant/composables/useAssistantConversations'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const auth = useAuthStore()
const route = useRoute()
const {
  conversations,
  sortedConversations,
  activeConversation,
  draft,
  newConversation,
  selectConversation,
  deleteConversation,
  send,
  stop,
  canSend,
  listLoading,
  listError,
  listHasMore,
  loadConversations,
  loadMessages,
} = useAssistantConversations(toRef(props, 'open'))
const historyOpen = ref(false)
const historyKeyword = ref('')
const messageList = ref<HTMLElement>()
const composer = ref<{ focus: () => void }>()
const visibleConversations = computed(() =>
  sortedConversations.value.filter((item) => item.title.includes(historyKeyword.value.trim())),
)
const questionIcons = {
  publish: PlusOutlined,
  verification: UserOutlined,
  safety: SafetyCertificateOutlined,
  orders: ShoppingOutlined,
}

function focusComposer(): void {
  void nextTick(() => composer.value?.focus())
}
function startConversation(): void {
  newConversation()
  historyOpen.value = false
  focusComposer()
}
function openConversation(id: string): void {
  selectConversation(id)
  historyOpen.value = false
  focusComposer()
}
function chooseQuestion(question: string): void {
  draft.value = question
  focusComposer()
}
function submit(): void {
  void send()
  focusComposer()
}
async function loadEarlier(): Promise<void> {
  const height = messageList.value?.scrollHeight ?? 0
  preserveScroll = true
  await loadMessages(activeConversation.value, true)
  await nextTick()
  if (messageList.value) messageList.value.scrollTop = messageList.value.scrollHeight - height
  preserveScroll = false
}
let preserveScroll = false
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault()
    submit()
  }
}
function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp)
}
watch(
  () => [
    props.open,
    historyOpen.value,
    activeConversation.value.id,
    activeConversation.value.messages.length,
    activeConversation.value.messages.at(-1)?.content,
  ],
  async () => {
    await nextTick()
    if (messageList.value && !preserveScroll)
      messageList.value.scrollTop = activeConversation.value.messages.length
        ? messageList.value.scrollHeight
        : 0
  },
)
</script>

<template>
  <Transition name="assistant-panel">
    <section
      v-show="open"
      id="assistant-chat-panel"
      class="assistant-panel"
      role="region"
      aria-label="循物智能助手"
      @keydown.esc.stop="emit('close')"
    >
      <header class="panel-header">
        <div class="agent-avatar"><RobotOutlined aria-hidden="true" /></div>
        <div class="agent-heading">
          <div class="agent-title">
            <h2>循物智能助手</h2>
            <span class="agent-badge">Agent</span>
          </div>
        </div>
        <Button type="text" class="close-button" aria-label="关闭智能助手" @click="emit('close')">
          <CloseOutlined />
        </Button>
      </header>

      <div class="session-toolbar">
        <Button class="new-session" @click="startConversation"><PlusOutlined />新建会话</Button>
        <Button
          type="text"
          :class="{ 'history-active': historyOpen }"
          :aria-expanded="historyOpen"
          aria-controls="assistant-conversation-history"
          @click="historyOpen = !historyOpen"
          ><HistoryOutlined />历史会话<span class="session-count">{{
            conversations.length
          }}</span></Button
        >
      </div>

      <div v-if="!auth.isAuthenticated" class="login-notice">
        <p>登录后即可使用智能助手，并查看历史会话。</p>
        <RouterLink :to="{ name: ROUTE_NAMES.login, query: { redirect: route.fullPath } }">
          <Button type="primary">登录 / 注册</Button>
        </RouterLink>
      </div>
      <Alert v-if="listError" class="assistant-error" type="error" :message="listError" show-icon>
        <template #action><Button size="small" @click="loadConversations()">重试</Button></template>
      </Alert>

      <template v-if="historyOpen">
        <div id="assistant-conversation-history" class="history-view">
          <div class="history-heading">
            <Button type="text" aria-label="返回当前会话" @click="historyOpen = false"
              ><ArrowLeftOutlined
            /></Button>
            <h3>会话记录</h3>
            <span>{{ conversations.length }} 个会话</span>
          </div>
          <Input
            v-model:value="historyKeyword"
            placeholder="搜索会话标题"
            aria-label="搜索会话"
            allow-clear
          />
          <div class="history-list">
            <Empty
              v-if="!visibleConversations.length"
              :image="Empty.PRESENTED_IMAGE_SIMPLE"
              description="没有找到相关会话"
            />
            <div
              v-for="conversation in visibleConversations"
              :key="conversation.id"
              class="history-item"
              :class="{ selected: conversation.id === activeConversation.id }"
            >
              <button
                class="session-select"
                :aria-current="conversation.id === activeConversation.id ? 'true' : undefined"
                @click="openConversation(conversation.id)"
              >
                <MessageOutlined aria-hidden="true" />
                <span class="session-summary">
                  <strong>{{ conversation.title }}</strong>
                  <span
                    >{{
                      conversation.streaming
                        ? '正在回复 · '
                        : conversation.pendingAsk
                          ? '等待补充 · '
                          : ''
                    }}{{ formatDate(conversation.updatedAt) }}</span
                  >
                </span>
                <span v-if="conversation.id === activeConversation.id" class="current-label"
                  >当前</span
                >
              </button>
              <Popconfirm
                title="删除这个会话及其消息？"
                ok-text="删除"
                cancel-text="取消"
                placement="left"
                @confirm="deleteConversation(conversation.id)"
              >
                <Button
                  type="text"
                  class="delete-session"
                  :loading="conversation.deleting"
                  :disabled="conversation.streaming && !conversation.serverId"
                  :aria-label="`删除会话：${conversation.title}`"
                  ><DeleteOutlined
                /></Button>
              </Popconfirm>
            </div>
            <Button v-if="listHasMore" block :loading="listLoading" @click="loadConversations(true)"
              >加载更多会话</Button
            >
            <Spin v-else-if="listLoading" class="history-loading" />
          </div>
          <p class="history-note">已发送的会话保存在账号中，未发送的草稿仅在本页保留。</p>
        </div>
      </template>

      <template v-else>
        <div class="conversation-heading">
          <span class="conversation-title">{{ activeConversation.title }}</span>
          <Button
            v-if="activeConversation.serverId"
            type="text"
            size="small"
            :disabled="activeConversation.streaming"
            :loading="activeConversation.loading"
            @click="loadMessages()"
            >刷新记录</Button
          >
          <span v-else class="preview-label">开启新话题</span>
        </div>
        <Alert
          v-if="activeConversation.error"
          class="assistant-error"
          type="warning"
          :message="activeConversation.error"
          show-icon
        />
        <div ref="messageList" class="chat-body">
          <div
            v-if="activeConversation.loading && !activeConversation.messages.length"
            class="history-loading"
          >
            <Spin />
          </div>
          <Button
            v-if="activeConversation.hasMore"
            class="earlier-button"
            type="link"
            :loading="activeConversation.loading"
            :disabled="activeConversation.streaming"
            @click="loadEarlier"
            >加载更早消息</Button
          >
          <div
            v-if="!activeConversation.messages.length && !activeConversation.loading"
            class="welcome"
          >
            <div class="welcome-icon">
              <RobotOutlined aria-hidden="true" /><span class="sparkle">✦</span>
            </div>
            <span class="welcome-eyebrow">HELLO, CAMPUS</span>
            <h3>你好，有什么可以帮你？</h3>
            <p>从发布闲置到安心交易，<br />校园生活里的小问题，都可以问我。</p>
            <div class="question-grid">
              <button
                v-for="question in ASSISTANT_QUESTIONS"
                :key="question.icon"
                class="question-card"
                @click="chooseQuestion(question.question)"
              >
                <component
                  :is="questionIcons[question.icon]"
                  class="question-icon"
                  aria-hidden="true"
                />
                <strong>{{ question.title }}</strong><span>{{ question.description }}</span>
                <ArrowRightOutlined class="question-arrow" aria-hidden="true" />
              </button>
            </div>
          </div>
          <div
            v-else-if="activeConversation.messages.length"
            class="message-list"
            role="log"
            aria-label="助手聊天记录"
            aria-live="polite"
            aria-relevant="additions"
          >
            <div
              v-for="message in activeConversation.messages"
              :key="message.id"
              class="message"
              :class="message.role"
            >
              <div v-if="message.role === 'assistant'" class="message-avatar">
                <RobotOutlined aria-hidden="true" />
              </div>
              <div class="message-content">
                <span class="message-author">{{
                  message.role === 'user'
                    ? '你'
                    : message.clarification
                      ? '循物助手 · 需要你补充'
                      : '循物助手'
                }}</span>
                <div class="message-bubble">
                  {{
                    message.content || (activeConversation.streaming ? '正在思考…' : '暂未收到回复')
                  }}
                </div>
                <div
                  v-if="
                    message.clarification &&
                    activeConversation.pendingAsk?.toolCallId ===
                      message.clarification.toolCallId &&
                    !activeConversation.streaming
                  "
                  class="clarification-options"
                >
                  <Button
                    v-for="option in message.clarification.options"
                    :key="option"
                    size="small"
                    @click="chooseQuestion(option)"
                    >{{ option }}</Button
                  >
                  <small>选择一项或在下方输入补充信息，再发送。</small>
                </div>
              </div>
            </div>
          </div>
        </div>
        <footer class="composer-footer">
          <div class="quick-questions" aria-label="快捷提问">
            <button @click="chooseQuestion('怎么发布我的第一件闲置？')">怎么发布闲置</button>
            <button @click="chooseQuestion('在哪里查看我的订单进度？')">查看订单</button>
            <button @click="chooseQuestion('校园面交时需要注意什么？')">交易安全</button>
          </div>
          <div class="composer-box">
            <p v-if="activeConversation.pendingAsk" class="clarification-hint">
              请补充：{{ activeConversation.pendingAsk.question }}
            </p>
            <Input.TextArea
              ref="composer"
              v-model:value="draft"
              aria-label="向智能助手提问"
              placeholder="想了解什么？在这里问问我…"
              :maxlength="ASSISTANT_INPUT_LIMIT"
              :auto-size="{ minRows: 2, maxRows: 4 }"
              :bordered="false"
              :disabled="!auth.isAuthenticated"
              @keydown="onKeydown"
            />
            <div class="composer-actions">
              <span class="input-hint">Enter 发送 · Shift + Enter 换行</span>
              <span v-if="draft.length" class="character-count"
                >{{ draft.length }}/{{ ASSISTANT_INPUT_LIMIT }}</span
              >
              <Button
                v-if="activeConversation.streaming"
                class="stop-button"
                :loading="activeConversation.stopping"
                :disabled="!activeConversation.serverId"
                aria-label="停止生成"
                @click="stop()"
                >停止</Button
              >
              <Button
                v-else
                type="primary"
                class="send-button"
                aria-label="发送给智能助手"
                :disabled="!canSend"
                @click="submit"
                ><ArrowUpOutlined
              /></Button>
            </div>
          </div>
          <p class="preview-note">AI 回答仅供参考，请核实重要交易信息。</p>
        </footer>
      </template>
    </section>
  </Transition>
</template>

<style scoped>
.login-notice {
  padding: 12px 18px;
  background: var(--color-primary-surface);
  font-size: 12px;
}
.login-notice p {
  margin-bottom: 8px;
}
.login-notice .ant-btn {
  height: 30px;
  font-size: 12px;
}
.assistant-error {
  margin: 8px 16px;
  flex-shrink: 0;
  font-size: 12px;
}
.history-loading {
  display: grid;
  place-items: center;
  padding: 24px;
}
.earlier-button {
  display: block;
  margin: 8px auto 0;
}
.clarification-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.clarification-options .ant-btn {
  height: auto;
  min-height: 28px;
  white-space: normal;
}
.clarification-options small {
  flex-basis: 100%;
  color: var(--color-text-secondary);
}
.clarification-hint {
  padding: 5px 7px;
  color: var(--color-primary);
  font-size: 11px;
}
.stop-button.ant-btn {
  height: 30px;
  padding-inline: 9px;
  font-size: 11px;
}
.assistant-panel {
  position: fixed;
  top: 50%;
  right: 88px;
  z-index: 45;
  display: flex;
  flex-direction: column;
  width: 420px;
  height: min(740px, calc(100dvh - 32px));
  min-height: 0;
  transform: translateY(-50%);
  overflow: hidden;
  border: 1px solid var(--color-border-soft);
  border-radius: 22px;
  background: var(--color-surface);
  box-shadow:
    0 12px 48px var(--color-card-shadow),
    0 2px 12px var(--color-card-shadow);
}
.panel-header {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 20px 18px 16px;
}
.agent-avatar,
.message-avatar {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: var(--color-primary);
  background: var(--color-primary-surface);
}
.agent-avatar {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  font-size: 25px;
}
.agent-heading {
  flex: 1;
  min-width: 0;
}
.agent-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.agent-title h2 {
  font-size: 17px;
  font-weight: 650;
}
.agent-badge {
  padding: 0 6px;
  border: 1px solid var(--color-primary-border);
  border-radius: 5px;
  color: var(--color-primary);
  font-size: 10px;
  line-height: 18px;
}
.agent-heading p {
  margin-top: 2px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.close-button.ant-btn {
  width: 30px;
  height: 30px;
  padding: 0;
  color: var(--color-text-secondary);
}
.session-toolbar {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 0 18px 14px;
  border-bottom: 1px solid var(--color-border-soft);
}
.session-toolbar .ant-btn {
  height: 34px;
  padding-inline: 11px;
  font-size: 12px;
  box-shadow: none;
}
.new-session.ant-btn {
  color: var(--color-primary);
  border-color: var(--color-primary-border);
  background: var(--color-primary-surface);
}
.session-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 6px;
  background: var(--color-surface-low);
  font-size: 10px;
}
.history-active {
  color: var(--color-primary);
}
.conversation-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px 0;
}
.conversation-title {
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.preview-label {
  flex-shrink: 0;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.chat-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.welcome {
  padding: 30px 20px 22px;
}
.welcome-icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  margin-bottom: 18px;
  border-radius: 20px;
  background: var(--color-primary-surface);
  color: var(--color-primary);
  font-size: 34px;
  transform: rotate(-5deg);
}
.sparkle {
  position: absolute;
  top: -9px;
  right: -7px;
  font-size: 24px;
}
.welcome-eyebrow {
  color: var(--color-primary);
  font-family: var(--font-heading);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 1.7px;
}
.welcome h3 {
  margin: 7px 0 10px;
  color: var(--color-text);
  font-size: 23px;
  font-weight: 650;
  letter-spacing: -0.5px;
}
.welcome p {
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.9;
}
.question-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 24px;
}
.question-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 13px 12px;
  border: 1px solid var(--color-border-soft);
  border-radius: 13px;
  background: var(--color-background);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.18s,
    border-color 0.18s;
}
.question-icon {
  margin-bottom: 4px;
  color: var(--color-primary);
  font-size: 19px;
}
.question-card strong {
  color: var(--color-text);
  font-size: 12px;
  font-weight: 600;
}
.question-card > span:not(.anticon) {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.question-arrow {
  position: absolute;
  top: 15px;
  right: 12px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.question-card:hover {
  border-color: var(--color-primary-border);
  background: var(--color-primary-surface);
}
.composer-footer {
  flex-shrink: 0;
  padding: 12px 16px 10px;
  border-top: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.quick-questions {
  display: flex;
  gap: 7px;
  margin-bottom: 10px;
}
.quick-questions button {
  padding: 5px 10px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: 11px;
  cursor: pointer;
}
.quick-questions button:hover {
  color: var(--color-primary);
  border-color: var(--color-primary-border);
}
.composer-box {
  padding: 6px;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  transition: border-color 0.18s;
}
.composer-box:focus-within {
  border-color: var(--color-primary);
}
.composer-box :deep(textarea.ant-input) {
  padding: 7px 7px 4px;
  font-size: 13px;
  line-height: 1.7;
  resize: none;
}
.composer-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 2px 1px 7px;
}
.input-hint,
.character-count {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.input-hint {
  flex: 1;
}
.send-button.ant-btn {
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 10px;
  box-shadow: none;
}
.preview-note {
  margin-top: 8px;
  color: var(--color-text-secondary);
  text-align: center;
  font-size: 10px;
}
.message-list {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 22px 18px;
}
.message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.message-avatar {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  font-size: 17px;
}
.message-content {
  max-width: 88%;
  min-width: 0;
}
.message-author {
  display: block;
  margin-bottom: 7px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.message-bubble {
  padding: 12px 14px;
  border-radius: 0 14px 14px;
  background: var(--color-surface-low);
  color: var(--color-text);
  font-size: 13px;
  line-height: 1.85;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.message.user {
  justify-content: flex-end;
}
.user .message-author {
  text-align: right;
}
.user .message-bubble {
  border-radius: 14px 0 14px 14px;
  background: var(--color-primary);
  color: var(--color-surface);
}
.history-view {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding: 15px 16px 12px;
}
.history-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}
.history-heading .ant-btn {
  width: 28px;
  height: 28px;
  padding: 0;
}
.history-heading h3 {
  flex: 1;
  font-size: 14px;
}
.history-heading > span {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.history-view > .ant-input-affix-wrapper {
  height: 36px;
  background: var(--color-background);
  font-size: 12px;
}
.history-view :deep(.ant-input-affix-wrapper input) {
  background: transparent;
}
.history-list {
  flex: 1;
  min-height: 0;
  margin-top: 14px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.history-item {
  display: flex;
  align-items: center;
  margin-bottom: 7px;
  border: 1px solid transparent;
  border-radius: 12px;
}
.history-item:hover {
  background: var(--color-background);
}
.history-item.selected {
  border-color: var(--color-primary-border);
  background: var(--color-primary-surface);
}
.session-select {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 10px;
  min-width: 0;
  padding: 14px 0 14px 12px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.session-select > .anticon {
  color: var(--color-primary);
  font-size: 17px;
}
.session-summary {
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 5px;
  min-width: 0;
}
.session-summary strong {
  overflow: hidden;
  color: var(--color-text);
  font-size: 12px;
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.session-summary > span {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.current-label {
  color: var(--color-primary);
  font-size: 10px;
}
.delete-session.ant-btn {
  width: 30px;
  height: 30px;
  margin: 0 6px;
  padding: 0;
  color: var(--color-text-secondary);
}
.delete-session.ant-btn:hover {
  color: var(--color-error);
  background: var(--color-error-surface);
}
.history-note {
  padding-top: 12px;
  color: var(--color-text-secondary);
  font-size: 10px;
  text-align: center;
}
.assistant-panel-enter-active,
.assistant-panel-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.assistant-panel-enter-from,
.assistant-panel-leave-to {
  opacity: 0;
  transform: translate(12px, -50%);
}
@media (max-height: 800px) {
  .welcome-icon {
    display: none;
  }
  .welcome {
    padding-block: 18px;
  }
  .welcome h3 {
    font-size: 21px;
  }
  .question-grid {
    margin-top: 16px;
  }
  .question-card {
    gap: 4px;
    padding: 10px 12px;
  }
  .question-icon {
    margin-bottom: 0;
  }
}
@media (max-width: 767px) {
  .assistant-panel {
    top: auto;
    right: 10px;
    bottom: calc(92px + env(safe-area-inset-bottom, 0px));
    width: min(420px, calc(100% - 20px));
    height: min(740px, calc(100dvh - 110px - env(safe-area-inset-bottom, 0px)));
    border-radius: 18px;
    transform: none;
  }
  .assistant-panel-enter-from,
  .assistant-panel-leave-to {
    transform: translateY(12px);
  }
  .panel-header {
    padding-top: 15px;
  }
  .welcome {
    padding-top: 20px;
  }
  .welcome h3 {
    font-size: 21px;
  }
}
</style>
