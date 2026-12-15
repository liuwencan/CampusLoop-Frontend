import { defineAsyncComponent } from 'vue'

export const AssistantChatPanel = defineAsyncComponent(
  () => import('./components/AssistantChatPanel.vue'),
)
