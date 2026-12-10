<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Alert, Button, Form, FormItem, Input, Modal, Spin, Tag } from 'ant-design-vue'
import type { FormInstance } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { useIdentityVerification } from '../composables/useIdentityVerification'
import { verificationLabel } from '../presentation/verification'
import type { VerificationStatus } from '../types/auth.types'
import type { CampusVerificationValues } from '../types/verification.types'
import { CAMPUS_VERIFICATION_RULES } from '../validation/verification.rules'
import CampusVerificationFields from './CampusVerificationFields.vue'

const props = defineProps<{ kind: 'campus' | 'real' }>()
const emit = defineEmits<{
  close: []
  status: [kind: 'campus' | 'real', status: VerificationStatus, hasApplication?: boolean]
}>()
const verification = useIdentityVerification()
const {
  campusStatus,
  campusDetails,
  hasCampusApplication,
  campusConflict,
  realStatus,
  maskedIdNumber,
  loading,
  loadError,
  campusSubmitting,
  realSubmitting,
  campusError,
  realError,
} = verification
const form = ref<FormInstance>()
const values = reactive({ realName: '', idNumber: '' })
const campusValues = ref<CampusVerificationValues>({
  studentNumber: '',
  realName: '',
  schoolName: '',
  campusName: '',
})
const submitted = ref(false)
const isCampus = computed(() => props.kind === 'campus')
const title = computed(() => (isCampus.value ? '校园身份认证' : '实名认证'))
const status = computed(() => (isCampus.value ? campusStatus.value : realStatus.value))
const submitting = computed(() => campusSubmitting.value || realSubmitting.value)
const error = computed(() => (isCampus.value ? campusError.value : realError.value))
const blocked = computed(
  () => loading.value || Boolean(loadError.value) || status.value === 'VERIFIED' || submitted.value,
)
const rules = computed((): Record<string, Rule[]> =>
  isCampus.value
    ? CAMPUS_VERIFICATION_RULES
    : {
        realName: [
          { required: true, whitespace: true, message: '请输入真实姓名。' },
          { max: 100, message: '姓名不能超过 100 字。' },
        ],
        idNumber: [
          { required: true, message: '请输入身份证号码。' },
          { pattern: /^\d{17}[\dXx]$/, message: '请输入有效的 18 位身份证号码。' },
        ],
      },
)

async function load(): Promise<void> {
  await verification.load(props.kind)
  if (isCampus.value && !loadError.value) campusValues.value = { ...campusDetails.value }
  if (!loadError.value) reportStatus()
}

function reportStatus(): void {
  if (isCampus.value) emit('status', 'campus', status.value, hasCampusApplication.value)
  else emit('status', 'real', status.value)
}

async function submit(): Promise<void> {
  if (blocked.value || submitting.value) return
  try {
    await form.value?.validate()
  } catch {
    return
  }
  if (blocked.value || submitting.value) return
  const success = isCampus.value
    ? await verification.submitCampus(campusValues.value)
    : await verification.submitReal(values.realName.trim(), values.idNumber.trim().toUpperCase())
  if (success) {
    values.idNumber = ''
    submitted.value = true
    reportStatus()
  } else if (isCampus.value && campusConflict.value) {
    if (!loadError.value) {
      campusValues.value = { ...campusDetails.value }
      reportStatus()
    }
  }
}

function close(): void {
  if (submitting.value) return
  values.idNumber = ''
  emit('close')
}

onMounted(() => void load())
</script>

<template>
  <Modal
    :open="true"
    :title="title"
    centered
    :width="520"
    :closable="!submitting"
    :mask-closable="!submitting"
    :keyboard="!submitting"
    @cancel="close"
  >
    <Spin :spinning="loading">
      <div class="verification-dialog">
        <div class="dialog-status">
          <span>当前状态</span>
          <Tag :color="status === 'VERIFIED' ? 'success' : 'warning'">{{
            isCampus && status === 'PENDING' && !hasCampusApplication
              ? '未提交'
              : verificationLabel(status)
          }}</Tag>
        </div>
        <Alert v-if="loadError" type="error" :message="loadError" show-icon>
          <template #action><Button size="small" @click="load">重试</Button></template>
        </Alert>
        <Alert
          v-if="submitted"
          type="success"
          :message="status === 'VERIFIED' ? '认证已通过。' : '认证申请已提交，请等待审核结果。'"
          show-icon
          role="status"
        />
        <template v-if="!submitted && (isCampus || status !== 'VERIFIED')">
          <p v-if="!isCampus" class="dialog-hint">
            请输入身份证上的真实姓名与身份证号码。提交后仅展示脱敏身份证号。
          </p>
          <p v-if="!isCampus && maskedIdNumber" class="dialog-hint">
            已提交身份证号：{{ maskedIdNumber }}
          </p>
          <Form
            ref="form"
            :model="isCampus ? campusValues : values"
            :rules="rules"
            layout="vertical"
            :disabled="blocked || submitting"
            @finish="submit"
          >
            <CampusVerificationFields v-if="isCampus" v-model="campusValues" />
            <template v-else>
              <FormItem label="真实姓名" name="realName">
                <Input
                  v-model:value="values.realName"
                  :maxlength="100"
                  autocomplete="off"
                  placeholder="请输入真实姓名"
                />
              </FormItem>
              <FormItem label="身份证号码" name="idNumber">
                <Input
                  v-model:value="values.idNumber"
                  :maxlength="18"
                  autocomplete="off"
                  placeholder="请输入 18 位身份证号码"
                />
              </FormItem>
            </template>
          </Form>
          <Alert v-if="error" type="error" :message="error" show-icon role="alert" />
        </template>
      </div>
    </Spin>
    <template #footer>
      <Button :disabled="submitting" @click="close">{{
        submitted || status === 'VERIFIED' ? '关闭' : '取消'
      }}</Button>
      <Button
        v-if="!submitted && status !== 'VERIFIED'"
        type="primary"
        :loading="submitting"
        :disabled="blocked"
        @click="submit"
        >提交认证</Button
      >
    </template>
  </Modal>
</template>

<style scoped>
.verification-dialog {
  display: grid;
  gap: 16px;
  padding-top: 12px;
}
.dialog-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--color-text-secondary);
}
.dialog-status :deep(.ant-tag) {
  margin: 0;
}
.dialog-hint {
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 22px;
}
.verification-dialog :deep(.ant-form-item:last-child) {
  margin-bottom: 12px;
}
</style>
