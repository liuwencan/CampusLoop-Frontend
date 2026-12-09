<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Alert, Button, Form, FormItem, Input, Modal, Spin, Tag } from 'ant-design-vue'
import type { FormInstance } from 'ant-design-vue'
import type { Rule } from 'ant-design-vue/es/form'
import { useIdentityVerification } from '../composables/useIdentityVerification'
import { verificationLabel } from '../presentation/verification'
import type { VerificationStatus } from '../types/auth.types'

const props = defineProps<{ kind: 'campus' | 'real' }>()
const emit = defineEmits<{
  close: []
  status: [kind: 'campus' | 'real', status: VerificationStatus]
}>()
const verification = useIdentityVerification()
const {
  campusStatus,
  realStatus,
  campusReviewReason,
  realReviewReason,
  maskedIdNumber,
  loading,
  loadError,
  campusSubmitting,
  realSubmitting,
  campusError,
  realError,
} = verification
const form = ref<FormInstance>()
const values = reactive({ evidenceDescription: '', realName: '', idNumber: '' })
const submitted = ref(false)
const isCampus = computed(() => props.kind === 'campus')
const title = computed(() => (isCampus.value ? '校园身份认证' : '实名认证'))
const status = computed(() => (isCampus.value ? campusStatus.value : realStatus.value))
const reviewReason = computed(() =>
  isCampus.value ? campusReviewReason.value : realReviewReason.value,
)
const submitting = computed(() => campusSubmitting.value || realSubmitting.value)
const error = computed(() => (isCampus.value ? campusError.value : realError.value))
const blocked = computed(
  () => loading.value || Boolean(loadError.value) || status.value === 'VERIFIED' || submitted.value,
)
const rules = computed((): Record<string, Rule[]> =>
  isCampus.value
    ? {
        evidenceDescription: [
          { required: true, whitespace: true, message: '请填写校园身份核验说明。' },
          { max: 500, message: '核验说明不能超过 500 字。' },
        ],
      }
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
  await verification.load()
  if (!loadError.value) emit('status', props.kind, status.value)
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
    ? await verification.submitCampus(values.evidenceDescription.trim())
    : await verification.submitReal(values.realName.trim(), values.idNumber.trim().toUpperCase())
  if (success) {
    values.idNumber = ''
    submitted.value = true
    emit('status', props.kind, status.value)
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
            verificationLabel(status)
          }}</Tag>
        </div>
        <Alert v-if="loadError" type="error" :message="loadError" show-icon>
          <template #action><Button size="small" @click="load">重试</Button></template>
        </Alert>
        <Alert v-if="reviewReason" type="warning" :message="reviewReason" show-icon />
        <Alert
          v-if="submitted"
          type="success"
          message="认证申请已提交，请等待审核结果。"
          show-icon
          role="status"
        />
        <Alert v-if="status === 'VERIFIED'" type="success" message="你已完成此项认证。" show-icon />
        <template v-if="!submitted && status !== 'VERIFIED'">
          <p v-if="isCampus" class="dialog-hint">
            请填写所在学校、校区、院系及学籍核验说明，提交后由管理员审核。
          </p>
          <p v-else class="dialog-hint">
            请输入身份证上的真实姓名与身份证号码。提交后仅展示脱敏身份证号。
          </p>
          <p v-if="!isCampus && maskedIdNumber" class="dialog-hint">
            已提交身份证号：{{ maskedIdNumber }}
          </p>
          <Form
            ref="form"
            :model="values"
            :rules="rules"
            layout="vertical"
            :disabled="blocked || submitting"
            @finish="submit"
          >
            <FormItem v-if="isCampus" label="校园身份核验说明" name="evidenceDescription">
              <Input.TextArea
                v-model:value="values.evidenceDescription"
                :rows="5"
                :maxlength="500"
                show-count
                placeholder="例如：某某大学某校区，计算机学院在读学生，学号为……"
              />
            </FormItem>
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
