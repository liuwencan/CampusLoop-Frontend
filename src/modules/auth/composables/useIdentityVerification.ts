import { ref } from 'vue'
import { identityApi } from '@/api/identity/identity.api'
import type { IdentityStatus } from '@/api/identity/identity.dto'
import { normalizeError } from '@/services/http/error'

export function useIdentityVerification() {
  const campusStatus = ref<IdentityStatus>(null)
  const campusMethod = ref<'MANUAL' | 'EMAIL' | null>(null)
  const maskedEmail = ref<string | null>(null)
  const campusReviewReason = ref<string | null>(null)
  const realStatus = ref<IdentityStatus>(null)
  const maskedIdNumber = ref<string | null>(null)
  const realReviewReason = ref<string | null>(null)
  const loading = ref(true)
  const campusSubmitting = ref(false)
  const realSubmitting = ref(false)
  const loadError = ref('')
  const campusError = ref('')
  const realError = ref('')
  const campusFeedback = ref('')
  const realFeedback = ref('')

  async function load(): Promise<void> {
    loading.value = true
    loadError.value = ''
    const [campusResult, realResult] = await Promise.allSettled([
      identityApi.campusStatus(),
      identityApi.realStatus(),
    ])
    if (campusResult.status === 'fulfilled') {
      campusStatus.value = campusResult.value.status
      campusMethod.value = campusResult.value.method
      maskedEmail.value = campusResult.value.maskedEmail
      campusReviewReason.value = campusResult.value.reviewReason
    } else {
      loadError.value = normalizeError(campusResult.reason).message
    }
    if (realResult.status === 'fulfilled') {
      realStatus.value = realResult.value.status
      maskedIdNumber.value = realResult.value.maskedIdNumber
      realReviewReason.value = realResult.value.reviewReason
    } else {
      loadError.value = loadError.value || normalizeError(realResult.reason).message
    }
    loading.value = false
  }

  async function submitCampus(evidenceDescription: string): Promise<boolean> {
    campusError.value = ''
    campusFeedback.value = ''
    campusSubmitting.value = true
    try {
      const result = await identityApi.submitCampusManual({
        evidenceDescription,
        materialUrl: null,
      })
      campusStatus.value = result.status
      campusMethod.value = result.method
      maskedEmail.value = result.maskedEmail
      campusReviewReason.value = result.reviewReason
      campusFeedback.value = '申请已提交，工作人员将在 1 个工作日内完成核验。'
      return true
    } catch (error) {
      campusError.value = normalizeError(error).message
      return false
    } finally {
      campusSubmitting.value = false
    }
  }

  async function submitReal(realName: string, idNumber: string): Promise<boolean> {
    realError.value = ''
    realFeedback.value = ''
    realSubmitting.value = true
    try {
      const result = await identityApi.submitReal({ realName, idNumber })
      realStatus.value = result.status
      maskedIdNumber.value = result.maskedIdNumber
      realReviewReason.value = result.reviewReason
      realFeedback.value = '实名信息已提交，请等待审核结果。'
      return true
    } catch (error) {
      realError.value = normalizeError(error).message
      return false
    } finally {
      realSubmitting.value = false
    }
  }

  return {
    campusStatus,
    campusMethod,
    maskedEmail,
    campusReviewReason,
    realStatus,
    maskedIdNumber,
    realReviewReason,
    loading,
    campusSubmitting,
    realSubmitting,
    loadError,
    campusError,
    realError,
    campusFeedback,
    realFeedback,
    load,
    submitCampus,
    submitReal,
  }
}
