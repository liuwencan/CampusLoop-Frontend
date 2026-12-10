<script setup lang="ts">
import { ref } from 'vue'
import { Button, Input, Popover, Upload } from 'ant-design-vue'
import {
  PictureOutlined,
  SendOutlined,
  ShoppingOutlined,
  SmileOutlined,
} from '@ant-design/icons-vue'
import { CHAT_EMOJIS, CHAT_MAX_LENGTH, CHAT_QUICK_REPLIES } from '@/modules/messages/constants/chat'

const props = defineProps<{
  draft: string
  canShareProduct?: boolean
  disabled?: boolean
  uploading?: boolean
}>()
const emit = defineEmits<{
  'update:draft': [value: string]
  send: []
  shareProduct: []
  image: [file: File]
}>()
function selectImage(file: File): false {
  emit('image', file)
  return false
}
const emojiOpen = ref(false)
const composing = ref(false)
function handleKeydown(event: KeyboardEvent): void {
  if (
    event.key !== 'Enter' ||
    event.shiftKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.isComposing ||
    composing.value ||
    event.keyCode === 229
  )
    return
  event.preventDefault()
  if (!props.disabled && props.draft.trim()) emit('send')
}
function insertEmoji(emoji: string): void {
  emit('update:draft', `${props.draft}${emoji}`.slice(0, CHAT_MAX_LENGTH))
  emojiOpen.value = false
}
</script>

<template>
  <section class="chat-composer" aria-label="消息编辑区">
    <div class="quick-replies">
      <span>快捷问候</span
      ><Button
        v-for="reply in CHAT_QUICK_REPLIES"
        :key="reply"
        size="small"
        @click="emit('update:draft', reply)"
        >{{ reply }}</Button
      >
    </div>
    <div class="composer-toolbar">
      <Popover v-model:open="emojiOpen" trigger="click" placement="topLeft">
        <template #content
          ><div class="emoji-picker">
            <Button
              v-for="emoji in CHAT_EMOJIS"
              :key="emoji"
              type="text"
              :aria-label="`插入 ${emoji}`"
              @click="insertEmoji(emoji)"
              >{{ emoji }}</Button
            >
          </div></template
        >
        <Button type="text" aria-label="选择表情" title="表情"><SmileOutlined /></Button>
      </Popover>
      <Upload
        accept="image/jpeg,image/png,image/webp"
        :show-upload-list="false"
        :before-upload="selectImage"
        :disabled="disabled || uploading"
        ><Button
          type="text"
          aria-label="发送图片"
          title="发送图片"
          :loading="uploading"
          :disabled="disabled || uploading"
          ><PictureOutlined /></Button
      ></Upload>
      <Button
        type="text"
        class="share-product"
        :disabled="disabled || !canShareProduct"
        @click="emit('shareProduct')"
        ><ShoppingOutlined />发送商品</Button
      >
    </div>
    <Input.TextArea
      :value="draft"
      :disabled="disabled"
      :maxlength="CHAT_MAX_LENGTH"
      :rows="2"
      placeholder="和同学聊聊商品、价格或面交时间…"
      aria-label="消息内容"
      :bordered="false"
      @update:value="emit('update:draft', $event)"
      @keydown="handleKeydown"
      @compositionstart="composing = true"
      @compositionend="composing = false"
    />
    <div class="composer-footer">
      <span>Enter 发送，Shift + Enter 换行</span>
      <div>
        <span class="character-count">{{ draft.length }}/{{ CHAT_MAX_LENGTH }}</span
        ><Button type="primary" :disabled="disabled || !draft.trim()" @click="emit('send')"
          >发送<SendOutlined
        /></Button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.chat-composer {
  flex-shrink: 0;
  border-top: 1px solid var(--color-border-soft);
  background: var(--color-surface);
}
.quick-replies {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--color-border-soft);
}
.quick-replies > span {
  margin-right: 4px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.quick-replies .ant-btn {
  height: 26px;
  padding: 0 10px;
  border-color: var(--color-border-soft);
  border-radius: 14px;
  color: var(--color-text-secondary);
  font-size: 11px;
  box-shadow: none;
}
.composer-toolbar {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 8px 17px 2px;
}
.composer-toolbar .ant-btn {
  height: 30px;
  color: var(--color-text-secondary);
}
.composer-toolbar .anticon {
  font-size: 18px;
}
.composer-toolbar .share-product {
  padding-inline: 9px;
  font-size: 11px;
}
.share-product .anticon {
  font-size: 17px;
}
.chat-composer :deep(textarea) {
  min-height: 64px;
  padding: 7px 25px;
  resize: none;
  font-size: 13px;
  line-height: 1.8;
  box-shadow: none;
}
.chat-composer :deep(textarea::placeholder) {
  color: var(--color-text-secondary);
  opacity: 0.5;
}
.composer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 24px 16px;
}
.composer-footer > span,
.character-count {
  color: var(--color-text-secondary);
  opacity: 0.65;
  font-size: 10px;
}
.composer-footer > div {
  display: flex;
  align-items: center;
  gap: 15px;
}
.composer-footer .ant-btn {
  height: 34px;
  padding: 0 18px;
  border-radius: 8px;
  font-size: 12px;
  box-shadow: none;
}
.emoji-picker {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}
@media (max-width: 950px) {
  .quick-replies {
    padding-inline: 16px;
    gap: 6px;
  }
  .quick-replies > span {
    display: none;
  }
}
@media (max-width: 767px) {
  .composer-footer {
    padding-inline: 16px;
  }
  .composer-footer > span {
    font-size: 9px;
  }
  .chat-composer :deep(textarea) {
    padding-inline: 17px;
  }
}
</style>
