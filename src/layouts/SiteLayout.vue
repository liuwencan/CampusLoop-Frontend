<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Button } from 'ant-design-vue'
import { MessageOutlined, PlusCircleOutlined, RobotOutlined } from '@ant-design/icons-vue'
import { AssistantChatPanel } from '@/modules/assistant'
import { ROUTE_NAMES } from '@/shared/constants/routes'

const route = useRoute()
const assistantOpen = ref(false)
const showQuickActions = computed(
  () => !!route.name && !route.meta.guestOnly && route.name !== ROUTE_NAMES.notFound,
)

watch(
  () => route.fullPath,
  () => {
    assistantOpen.value = false
  },
)
</script>

<template>
  <div
    class="site-layout"
    :class="{
      'with-quick-actions': showQuickActions,
      'market-home-layout': route.name === ROUTE_NAMES.market,
    }"
  >
    <slot />

    <nav v-if="showQuickActions" class="quick-actions" aria-label="常用功能">
      <RouterLink
        class="quick-action"
        :to="{ name: ROUTE_NAMES.publish }"
        :aria-current="route.name === ROUTE_NAMES.publish ? 'page' : undefined"
      >
        <PlusCircleOutlined aria-hidden="true" />
        <span>发闲置</span>
      </RouterLink>
      <Button
        type="text"
        class="quick-action assistant-action"
        aria-controls="assistant-chat-panel"
        :aria-expanded="assistantOpen"
        @click="assistantOpen = !assistantOpen"
      >
        <RobotOutlined aria-hidden="true" />
        <span>智能助手</span>
      </Button>
      <RouterLink
        class="quick-action"
        :to="{ name: ROUTE_NAMES.messages }"
        :aria-current="route.name === ROUTE_NAMES.messages ? 'page' : undefined"
      >
        <MessageOutlined aria-hidden="true" />
        <span>消息</span>
      </RouterLink>
    </nav>

    <AssistantChatPanel :open="assistantOpen && showQuickActions" @close="assistantOpen = false" />
  </div>
</template>

<style scoped>
.market-home-layout {
  background: var(--color-surface);
}
.with-quick-actions {
  padding-right: 88px;
}
.quick-actions {
  position: fixed;
  top: 50%;
  right: 12px;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: 64px;
  padding: 8px 5px;
  transform: translateY(-50%);
  border: 1px solid var(--color-border-soft);
  border-radius: 32px;
  background: var(--color-surface);
  box-shadow: 0 4px 20px var(--color-card-shadow);
}
.quick-action {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 7px;
  width: 100%;
  height: 76px;
  padding: 0;
  border: 0;
  border-radius: 20px;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.4;
  text-decoration: none;
  white-space: nowrap;
  transition:
    color 0.18s ease,
    background-color 0.18s ease;
}
.quick-action + .quick-action::before {
  position: absolute;
  top: 0;
  left: 12px;
  right: 12px;
  height: 1px;
  background: var(--color-border-soft);
  content: '';
}
.quick-action :deep(.anticon) {
  font-size: 24px;
}
.assistant-action.ant-btn > span + span {
  margin-inline-start: 0;
}
.quick-action:hover,
.quick-action:focus-visible,
.quick-action[aria-current='page'],
.assistant-action[aria-expanded='true'] {
  color: var(--color-primary);
  background: var(--color-primary-surface);
}
@media (max-width: 767px) {
  .with-quick-actions {
    padding-right: 0;
    padding-bottom: calc(88px + env(safe-area-inset-bottom, 0px));
  }
  .quick-actions {
    top: auto;
    right: 12px;
    bottom: calc(12px + env(safe-area-inset-bottom, 0px));
    flex-direction: row;
    width: auto;
    padding: 4px;
    transform: none;
    border-radius: 24px;
  }
  .quick-action {
    width: 68px;
    height: 60px;
    gap: 5px;
    font-size: 11px;
  }
  .quick-action :deep(.anticon) {
    font-size: 21px;
  }
  .quick-action + .quick-action::before {
    top: 14px;
    left: 0;
    right: auto;
    width: 1px;
    height: 32px;
  }
}
</style>
