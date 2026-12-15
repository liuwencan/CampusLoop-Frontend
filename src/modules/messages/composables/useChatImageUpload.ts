import { onScopeDispose, ref, watch } from 'vue'
import { chatApi } from '@/api/chat/chat.api'
import { useAuthStore } from '@/modules/auth'
import { useChatStore } from '@/modules/messages/stores/chat.store'
import { normalizeError } from '@/services/http/error'

export function useChatImageUpload() {
  const auth = useAuthStore()
  const chat = useChatStore()
  const uploading = ref(false)
  const progress = ref(0)
  const failure = ref('')
  let controller: AbortController | undefined
  function cancel(): void {
    controller?.abort()
    controller = undefined
    uploading.value = false
  }
  watch(() => [auth.token, auth.user?.id], cancel, { flush: 'sync' })
  onScopeDispose(cancel)
  async function upload(conversationId: string, file: File): Promise<void> {
    if (uploading.value || !auth.isAuthenticated) return
    if (chat.conversations.find((entry) => entry.id === conversationId)?.isSystem) return
    failure.value = ''
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      failure.value = '请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。'
      return
    }
    const current = new AbortController()
    controller = current
    uploading.value = true
    progress.value = 0
    try {
      const result = await chatApi.uploadImage(file, current.signal, (value) => {
        if (!current.signal.aborted) progress.value = value
      })
      if (current.signal.aborted) return
      const url = result.urls[0]
      if (!url || !chat.send(conversationId, { type: 'IMAGE', url }))
        failure.value = '图片地址不可用，请重新上传。'
    } catch (error) {
      if (!current.signal.aborted) failure.value = normalizeError(error).message
    } finally {
      if (controller === current) {
        controller = undefined
        uploading.value = false
      }
    }
  }
  return { uploading, progress, failure, upload }
}
