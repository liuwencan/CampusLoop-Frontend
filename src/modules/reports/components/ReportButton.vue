<script setup lang="ts">
import { computed, onDeactivated, onScopeDispose, ref, useId, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Alert, Button, Input, Modal, message } from 'ant-design-vue'
import { FlagOutlined } from '@ant-design/icons-vue'
import { reportApi } from '@/api/report/report.api'
import { useAuthStore } from '@/modules/auth'
import { normalizeError } from '@/services/http/error'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { TARGET_LABELS, type ReportTarget } from '../model/report.mapper'

const props = defineProps<{
  targetType: ReportTarget
  targetId: number
  targetName: string
}>()
const MAX_REASON_LENGTH = 500
const reasonId = useId()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const open = ref(false)
const reason = ref('')
const failure = ref('')
const submitting = ref(false)
const title = computed(() => '举报' + TARGET_LABELS[props.targetType])
const valid = computed(
  () => reason.value.trim().length > 0 && reason.value.length <= MAX_REASON_LENGTH,
)
let revision = 0

function start() {
  if (!auth.isAuthenticated) {
    void router.push({ name: ROUTE_NAMES.login, query: { redirect: route.fullPath } })
    return
  }
  open.value = true
}

function reset() {
  revision++
  open.value = false
  submitting.value = false
  reason.value = ''
  failure.value = ''
}

async function submit() {
  if (!open.value || submitting.value || !valid.value || !auth.isAuthenticated) return
  const current = revision
  submitting.value = true
  failure.value = ''
  try {
    await reportApi.create({
      targetType: props.targetType,
      targetId: props.targetId,
      reason: reason.value.trim(),
    })
    if (current !== revision) return
    reset()
    message.success('举报已提交，可在个人中心的“我的举报”查看处理进度。')
  } catch (error) {
    if (current !== revision) return
    failure.value = normalizeError(error).message
    submitting.value = false
  }
}

watch([() => props.targetType, () => props.targetId, () => auth.token, () => auth.user?.id], reset)
onDeactivated(reset)
onScopeDispose(() => revision++)
</script>

<template>
  <Button type="text" size="small" class="report-button" :aria-label="title" @click="start">
    <FlagOutlined />举报
  </Button>
  <Modal
    v-if="open"
    open
    centered
    :title="title"
    ok-text="提交举报"
    cancel-text="取消"
    :confirm-loading="submitting"
    :ok-button-props="{ disabled: !valid }"
    :cancel-button-props="{ disabled: submitting }"
    :closable="!submitting"
    :keyboard="!submitting"
    :mask-closable="false"
    @ok="submit"
    @cancel="reset"
  >
    <div class="report-form">
      <p>{{ targetName }}</p>
      <label :for="reasonId">举报原因（必填）</label>
      <Input.TextArea
        :id="reasonId"
        v-model:value="reason"
        :rows="4"
        :maxlength="MAX_REASON_LENGTH"
        show-count
        :disabled="submitting"
        placeholder="请描述具体情况，方便管理员核实处理"
      />
      <Alert v-if="failure" type="error" show-icon :message="failure" />
    </div>
  </Modal>
</template>

<style scoped>
.report-button {
  flex-shrink: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.report-button:hover {
  color: var(--color-error);
}
.report-form {
  display: grid;
  gap: 10px;
  padding-block: 8px;
}
.report-form p {
  overflow-wrap: anywhere;
  color: var(--color-text-secondary);
}
</style>
