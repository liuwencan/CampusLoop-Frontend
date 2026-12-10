import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { chatApi } from '@/api/chat/chat.api'
import { useAuthStore } from '@/modules/auth'
import { useChatStore } from '@/modules/messages/stores/chat.store'
import { useChatImageUpload } from './useChatImageUpload'

vi.mock('@/api/chat/chat.api', () => ({ chatApi: { uploadImage: vi.fn() } }))
beforeEach(() => {
  setActivePinia(createPinia())
  const auth = useAuthStore()
  auth.token = 'token'
  auth.user = {
    id: 1,
    username: null,
    displayName: '我',
    role: 'USER',
    accountStatus: 'ACTIVE',
    campusVerification: null,
    realVerification: null,
  }
})
function setup() {
  let upload!: ReturnType<typeof useChatImageUpload>
  const wrapper = mount(
    defineComponent({
      setup() {
        upload = useChatImageUpload()
        return () => null
      },
    }),
  )
  const send = vi.spyOn(useChatStore(), 'send').mockReturnValue(true)
  return { upload, wrapper, send }
}

describe('聊天图片上传', () => {
  it('上传成功后向发起上传的会话发送 IMAGE URL，失败不发消息', async () => {
    const { upload, wrapper, send } = setup()
    vi.mocked(chatApi.uploadImage).mockResolvedValueOnce({ urls: ['https://example.com/chat.jpg'] })
    await upload.upload('5', new File(['image'], 'photo.jpg', { type: 'image/jpeg' }))
    expect(send).toHaveBeenCalledWith('5', { type: 'IMAGE', url: 'https://example.com/chat.jpg' })
    vi.mocked(chatApi.uploadImage).mockRejectedValueOnce(new Error('offline'))
    await upload.upload('6', new File(['image'], 'photo.jpg', { type: 'image/jpeg' }))
    expect(send).toHaveBeenCalledTimes(1)
    expect(upload.failure.value).not.toBe('')
    wrapper.unmount()
  })
  it('切换账号或离开页面取消上传，迟到的图片结果不会发给卖家', async () => {
    const { upload, wrapper, send } = setup()
    let resolveUpload!: (value: { urls: string[] }) => void
    vi.mocked(chatApi.uploadImage).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const pending = upload.upload('5', new File(['image'], 'photo.png', { type: 'image/png' }))
    const signal = vi.mocked(chatApi.uploadImage).mock.calls.at(-1)![1]
    useAuthStore().clearSession()
    expect(signal.aborted).toBe(true)
    resolveUpload({ urls: ['https://example.com/late.png'] })
    await pending
    expect(send).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
