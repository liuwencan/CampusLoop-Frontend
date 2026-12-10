import { computed, ref } from 'vue'
import { identityApi } from '@/api/identity/identity.api'
import type { CampusIdentityDto, IdentityStatus } from '@/api/identity/identity.dto'
import { normalizeError } from '@/services/http/error'
import type { CampusVerificationValues } from '../types/verification.types'

export function useIdentityVerification() {
  const campusStatus = ref<IdentityStatus>(null)
  const campusDetails = ref<CampusVerificationValues>({
    studentNumber: '',
    realName: '',
    schoolName: '',
    campusName: '',
  })
  const hasCampusApplication = computed(() =>
    Object.values(campusDetails.value).every((value) => Boolean(value.trim())),
  )
  const campusConflict = ref(false)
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

  function applyCampus(result: CampusIdentityDto): void {
    campusStatus.value = result.status
    campusDetails.value = {
      studentNumber: result.studentNumber ?? '',
      realName: result.realName ?? '',
      schoolName: result.schoolName ?? '',
      campusName: result.campusName ?? '',
    }
    campusReviewReason.value = result.reviewReason
  }

  async function load(kind?: 'campus' | 'real'): Promise<void> {
    loading.value = true
    loadError.value = ''
    const [campusResult, realResult] = await Promise.allSettled([
      kind === 'real' ? Promise.resolve(null) : identityApi.campusStatus(),
      kind === 'campus' ? Promise.resolve(null) : identityApi.realStatus(),
    ])
    if (campusResult.status === 'fulfilled') {
      if (campusResult.value) applyCampus(campusResult.value)
    } else {
      loadError.value = normalizeError(campusResult.reason).message
    }
    if (realResult.status === 'fulfilled') {
      if (realResult.value) {
        realStatus.value = realResult.value.status
        maskedIdNumber.value = realResult.value.maskedIdNumber
        realReviewReason.value = realResult.value.reviewReason
      }
    } else {
      loadError.value = loadError.value || normalizeError(realResult.reason).message
    }
    loading.value = false
  }

  async function submitCampus(values: CampusVerificationValues): Promise<boolean> {
    campusError.value = ''
    campusFeedback.value = ''
    campusConflict.value = false
    campusSubmitting.value = true
    try {
      const result = await identityApi.submitCampus({
        studentNumber: values.studentNumber.trim(),
        realName: values.realName.trim(),
        schoolName: values.schoolName.trim(),
        campusName: values.campusName.trim(),
      })
      applyCampus(result)
      campusFeedback.value = '校园认证申请已提交，请等待管理员审核。'
      return true
    } catch (error) {
      const normalized = normalizeError(error)
      campusConflict.value =
        normalized.code === 'RESOURCE_CONFLICT' || normalized.code === 'IDENTITY_ALREADY_VERIFIED'
      if (campusConflict.value) await load('campus')
      campusError.value =
        normalized.code === 'RESOURCE_CONFLICT'
          ? loadError.value
            ? '认证资料已发生变化，读取最新状态失败，请重试。'
            : '认证资料已发生变化，已重新读取最新状态，请确认资料后重试。'
          : normalized.message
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
      realFeedback.value =
        result.status === 'VERIFIED' ? '实名认证已通过。' : '实名信息已提交，请等待审核结果。'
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
    campusDetails,
    hasCampusApplication,
    campusConflict,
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
