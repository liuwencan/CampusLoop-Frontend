<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Alert, Button, Input, Spin, Tag } from 'ant-design-vue'
import { useRouter } from 'vue-router'
import {
  AuditOutlined,
  CheckCircleOutlined,
  IdcardOutlined,
  LockOutlined,
  MailOutlined,
  PlusCircleOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import { useIdentityVerification } from '../composables/useIdentityVerification'

const router = useRouter()
const props = defineProps<{ embedded?: boolean }>()
const keyword = ref('')
const campusSchool = ref('')
const campusProof = ref('')
const realName = ref('')
const identityNumber = ref('')
const verification = useIdentityVerification()
const {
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
} = verification

const campusStatusLabel = computed(() => statusLabel(campusStatus.value))
const realStatusLabel = computed(() => statusLabel(realStatus.value))
function statusLabel(status: string | null): string {
  if (status === 'VERIFIED') return '已认证'
  if (status === 'PENDING') return '待审核'
  if (status === 'REJECTED') return '已驳回'
  if (status === 'REVOKED') return '已撤销'
  return '待认证'
}

function statusColor(status: string | null): string {
  if (status === 'VERIFIED') return 'success'
  if (status === 'PENDING') return 'warning'
  if (status === 'REJECTED') return 'error'
  return 'default'
}

async function submitCampusVerification(): Promise<void> {
  if (!campusSchool.value.trim()) {
    campusError.value = '请填写所在校区与院系。'
    return
  }
  const description = [`所在校区与院系：${campusSchool.value.trim()}`]
  if (campusProof.value.trim()) description.push(`补充说明：${campusProof.value.trim()}`)
  await verification.submitCampus(description.join('\n'))
}

async function submitRealVerification(): Promise<void> {
  if (!realName.value.trim()) {
    realError.value = '请输入真实姓名。'
    return
  }
  if (!/^\d{17}[\dXx]$/.test(identityNumber.value.trim())) {
    realError.value = '请输入 18 位身份证号码。'
    return
  }
  const submitted = await verification.submitReal(
    realName.value.trim(),
    identityNumber.value.trim(),
  )
  if (submitted) identityNumber.value = ''
}

function navigateMarket(): void {
  void router.push({ name: ROUTE_NAMES.market })
}

onMounted(() => void verification.load())
</script>

<template>
  <div class="verification-layout" :class="{ embedded: props.embedded }">
    <div v-if="!props.embedded" class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar
      v-if="!props.embedded"
      view="account"
      @navigate="navigateMarket"
      @action="navigateMarket"
    />
    <div class="verification-workspace">
      <header v-if="!props.embedded" class="verification-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="verification-search"
            placeholder="搜索教材、数码、自行车或校内面交地点..."
            aria-label="搜索商品或校内面交地点"
            allow-clear
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }">
              <Button type="primary"><PlusCircleOutlined />发布闲置</Button>
            </RouterLink>
            <MarketUserMenu />
          </div>
        </div>
      </header>

      <main class="verification-content" tabindex="-1">
        <nav v-if="!props.embedded" class="breadcrumb" aria-label="当前位置">
          <RouterLink :to="{ name: ROUTE_NAMES.account }">个人中心</RouterLink>
          <span>/</span>
          <span>身份认证中心</span>
        </nav>

        <section class="page-heading">
          <div>
            <h1>身份认证中心</h1>
            <p>完成校园身份认证与实名认证后，即可解锁发布闲置商品与校内担保下单权限。</p>
          </div>
          <div v-if="!props.embedded" class="status-tabs" aria-label="认证状态概览">
            <span :class="{ active: campusStatus === 'VERIFIED' }"
              >校园{{ campusStatusLabel }}</span
            >
            <span :class="{ active: realStatus === 'VERIFIED' }">实名{{ realStatusLabel }}</span>
            <span v-if="campusStatus === 'PENDING' || realStatus === 'PENDING'">审核中</span>
            <span v-if="campusStatus === 'REJECTED' || realStatus === 'REJECTED'">已驳回</span>
          </div>
        </section>

        <Alert v-if="loadError" class="load-alert" type="warning" show-icon :message="loadError" />
        <Spin :spinning="loading" tip="正在读取认证状态...">
          <section v-if="!props.embedded" class="verification-banner" role="status">
            <div class="banner-icon"><SafetyCertificateOutlined /></div>
            <div class="banner-copy">
              <strong>完成实名认证解锁完整交易权限</strong>
              <p>校园身份可通过人工核验，完成下方实名认证后即可发布闲置与下单购买。</p>
            </div>
            <div class="banner-tags">
              <Tag color="success">校园身份：{{ campusStatusLabel }}</Tag>
              <Tag :color="statusColor(realStatus)">实名认证：{{ realStatusLabel }}</Tag>
            </div>
          </section>

          <section class="verification-grid" aria-label="身份认证项目">
            <article class="verification-card">
              <header class="card-heading">
                <div class="card-icon campus-icon"><AuditOutlined /></div>
                <div class="card-title">
                  <h2>校园身份认证</h2>
                  <p>确认本校在读学生或教职工身份</p>
                </div>
                <Tag :color="statusColor(campusStatus)">{{ campusStatusLabel }}</Tag>
              </header>

              <div class="summary-panel">
                <div>
                  <span>认证方式</span
                  ><strong>{{ campusMethod === 'EMAIL' ? '校园邮箱认证' : '人工校园认证' }}</strong>
                </div>
                <div>
                  <span>脱敏校园邮箱</span><strong>{{ maskedEmail || '未提交' }}</strong>
                </div>
                <div class="summary-note">
                  <span>审核说明</span>
                  <p>{{ campusReviewReason || '提交后将由校内管理员人工核验。' }}</p>
                </div>
              </div>

              <div class="verified-hint">
                <MailOutlined />
                <div>
                  <strong>校园邮箱验证认证</strong
                  ><span>经由邮箱验证升级认证，请使用下方人工申请入口。</span>
                </div>
                <Tag>暂不可用</Tag>
              </div>

              <div class="card-form">
                <div class="form-title-row">
                  <h3>人工校园认证申请</h3>
                  <span>人工审核约 1 个工作日</span>
                </div>
                <label for="campus-school">所在校区与院系（必填）</label>
                <Input
                  id="campus-school"
                  v-model:value="campusSchool"
                  placeholder="例如：紫金港校区 · 计算机科学与技术学院"
                />
                <label for="campus-proof">学籍核验说明（必填）</label>
                <Input.TextArea
                  id="campus-proof"
                  v-model:value="campusProof"
                  :rows="3"
                  placeholder="可填写学号后四位或在校学生信息，辅助管理员快速核验"
                />
                <p class="form-tip">当前无需上传证件附件，提交后将由校内管理员人工核验。</p>
                <p v-if="campusError" class="feedback error-feedback" role="alert">
                  {{ campusError }}
                </p>
                <p v-if="campusFeedback" class="feedback" role="status">{{ campusFeedback }}</p>
                <Button
                  type="primary"
                  block
                  :disabled="campusStatus === 'VERIFIED' || campusStatus === 'PENDING'"
                  :loading="campusSubmitting"
                  @click="submitCampusVerification"
                  >重新提交人工认证</Button
                >
              </div>
            </article>

            <article class="verification-card">
              <header class="card-heading">
                <div class="card-icon real-icon"><IdcardOutlined /></div>
                <div class="card-title">
                  <h2>实名认证</h2>
                  <p>保障校内担保交易双方权益与资金安全</p>
                </div>
                <Tag :color="statusColor(realStatus)">{{ realStatusLabel }}</Tag>
              </header>

              <div class="summary-panel real-summary">
                <div>
                  <span>实名姓名</span><strong>{{ realName || '未提交' }}</strong>
                </div>
                <div>
                  <span>脱敏身份证号</span><strong>{{ maskedIdNumber || '未提交' }}</strong>
                </div>
                <div class="summary-note">
                  <span>审核说明</span>
                  <p>{{ realReviewReason || '提交后系统仅保留并展示身份证号 4 位脱敏结果。' }}</p>
                </div>
              </div>

              <div class="privacy-note">
                <LockOutlined /><span
                  >实名信息仅用于校内交易风控核验，页面任何位置均不回显完整身份证号。</span
                >
              </div>

              <div class="card-form real-form">
                <div class="form-title-row">
                  <h3>提交实名信息</h3>
                  <span>仅需提交一次</span>
                </div>
                <label for="real-name">真实姓名（必填）</label>
                <Input
                  id="real-name"
                  v-model:value="realName"
                  placeholder="请输入身份证上的真实姓名"
                />
                <label for="identity-number">身份证号（必填，18 位）</label>
                <Input
                  id="identity-number"
                  v-model:value="identityNumber"
                  :maxlength="18"
                  placeholder="请输入 18 位二代居民身份证号码"
                />
                <p class="form-tip">提交后仅展示脱敏后 4 位（如 ************3819）。</p>
                <p v-if="realError" class="feedback error-feedback" role="alert">{{ realError }}</p>
                <p v-if="realFeedback" class="feedback" role="status">{{ realFeedback }}</p>
                <Button
                  type="primary"
                  block
                  :disabled="realStatus === 'VERIFIED' || realStatus === 'PENDING'"
                  :loading="realSubmitting"
                  @click="submitRealVerification"
                  >提交实名认证</Button
                >
              </div>
            </article>
          </section>

          <p class="security-footnote">
            <CheckCircleOutlined /> 双认证仅用于校内交易安全，认证信息将按平台隐私政策妥善保管。
          </p>
        </Spin>
      </main>
    </div>
  </div>
</template>

<style scoped>
.verification-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.verification-layout.embedded {
  display: block;
  min-height: 0;
}
.verification-layout.embedded .verification-content {
  padding: 0;
}
.verification-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.verification-toolbar {
  position: sticky;
  top: 0;
  z-index: 10;
  border-bottom: 1px solid var(--color-border-soft);
  background: var(--color-background);
}
.toolbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 10px 24px;
}
.verification-search {
  max-width: 580px;
  min-height: 40px;
  border-radius: 24px;
  background: var(--color-surface-low);
  padding-inline: 15px;
}
.verification-search :deep(.ant-input) {
  background: transparent;
  font-size: 13px;
}
.verification-search :deep(.ant-input-prefix) {
  margin-right: 10px;
  color: var(--color-text-secondary);
}
.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.toolbar-actions .ant-btn {
  height: 36px;
  padding-inline: 15px;
  box-shadow: none;
  font-size: 13px;
}
.verification-content {
  width: 100%;
  margin: 0 auto;
  padding: 18px 24px 24px;
}
.load-alert {
  margin-top: 16px;
}
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.breadcrumb a {
  color: var(--color-text-secondary);
  text-decoration: none;
}
.breadcrumb a:hover {
  color: var(--color-primary);
}
.page-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 24px;
  margin-top: 8px;
}
.page-heading h1 {
  font-family: var(--font-heading);
  font-size: 24px;
  line-height: 34px;
  font-weight: 650;
}
.page-heading p {
  margin-top: 3px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.status-tabs {
  display: flex;
  align-items: center;
  gap: 0;
  padding: 3px;
  border: 1px solid var(--color-border-soft);
  border-radius: 10px;
  background: var(--color-surface);
  white-space: nowrap;
}
.status-tabs span {
  padding: 5px 11px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.status-tabs span + span {
  border-left: 1px solid var(--color-border-soft);
}
.status-tabs .active {
  color: var(--color-primary);
  font-weight: 600;
}
.verification-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
  padding: 11px 12px;
  border: 1px solid var(--color-warning-border);
  border-radius: 12px;
  background: var(--color-warning-surface);
}
.banner-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--color-surface);
  color: var(--color-warning);
  font-size: 18px;
}
.banner-copy {
  min-width: 0;
}
.banner-copy strong {
  display: block;
  color: var(--color-warning-text);
  font-size: 13px;
  line-height: 19px;
}
.banner-copy p {
  margin-top: 1px;
  color: var(--color-warning-text);
  font-size: 11px;
  line-height: 17px;
}
.banner-tags {
  display: flex;
  gap: 7px;
  margin-left: auto;
  flex-shrink: 0;
}
.banner-tags :deep(.ant-tag) {
  margin: 0;
  border: 0;
  border-radius: 13px;
  font-size: 10px;
}
.verification-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  margin-top: 18px;
}
.verification-card {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--color-border-soft);
  border-radius: 13px;
  background: var(--color-surface);
  box-shadow: 0 2px 9px var(--color-card-shadow);
}
.card-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 13px;
  border-bottom: 1px solid var(--color-surface-container);
}
.card-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 10px;
  font-size: 18px;
}
.campus-icon {
  color: var(--color-primary);
  background: var(--color-primary-surface);
}
.real-icon {
  color: #2563eb;
  background: #e8effc;
}
.card-title {
  min-width: 0;
}
.card-title h2 {
  font-size: 16px;
  line-height: 21px;
  font-weight: 650;
}
.card-title p {
  margin-top: 1px;
  color: var(--color-text-secondary);
  font-size: 11px;
  line-height: 17px;
}
.card-heading :deep(.ant-tag) {
  margin-left: auto;
  border: 0;
  border-radius: 14px;
  font-size: 10px;
}
.summary-panel {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 20px;
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--color-surface-low);
}
.summary-panel > div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  padding: 2px 0 8px;
}
.summary-panel > div:nth-child(2) {
  align-items: flex-start;
}
.summary-panel span {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.summary-panel strong {
  overflow: hidden;
  font-size: 11px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.summary-note {
  grid-column: 1 / -1;
  padding-top: 8px !important;
  border-top: 1px solid var(--color-border-soft);
}
.summary-note p {
  color: var(--color-text);
  font-size: 11px;
  line-height: 17px;
}
.verified-hint,
.privacy-note {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 14px;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 11px;
}
.verified-hint > .anticon,
.privacy-note > .anticon {
  color: var(--color-primary);
  font-size: 14px;
}
.verified-hint > div {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}
.verified-hint strong {
  color: var(--color-text);
  font-size: 11px;
  font-weight: 500;
}
.verified-hint span {
  font-size: 10px;
}
.verified-hint :deep(.ant-tag) {
  margin-left: auto;
  border: 0;
  border-radius: 12px;
  font-size: 9px;
}
.privacy-note {
  align-items: flex-start;
  color: var(--color-text-secondary);
  line-height: 17px;
}
.privacy-note .anticon {
  margin-top: 2px;
  flex-shrink: 0;
}
.card-form {
  margin-top: 14px;
}
.form-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.form-title-row h3 {
  font-size: 13px;
  line-height: 20px;
  font-weight: 650;
}
.form-title-row span {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.card-form label {
  display: block;
  margin: 9px 0 5px;
  font-size: 10px;
  color: var(--color-text);
}
.card-form :deep(.ant-input),
.card-form :deep(.ant-input-affix-wrapper),
.card-form :deep(.ant-input-textarea) {
  border-radius: 8px;
  font-size: 11px;
}
.card-form :deep(.ant-input) {
  min-height: 34px;
  padding: 7px 10px;
}
.card-form :deep(textarea.ant-input) {
  min-height: 68px;
  resize: vertical;
}
.form-tip {
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 10px;
  line-height: 16px;
}
.feedback {
  margin-top: 7px;
  color: var(--color-success-text);
  font-size: 10px;
  line-height: 16px;
}
.error-feedback {
  color: var(--color-error);
}
.card-form .ant-btn {
  height: 36px;
  margin-top: 10px;
  border-radius: 8px;
  box-shadow: none;
  font-size: 11px;
}
.security-footnote {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 17px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.security-footnote .anticon {
  color: var(--color-primary);
}
@media (max-width: 1000px) {
  .page-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }
  .verification-grid {
    grid-template-columns: 1fr;
  }
  .status-tabs {
    align-self: stretch;
    justify-content: flex-start;
    overflow-x: auto;
  }
}
@media (max-width: 767px) {
  .verification-layout {
    display: flex;
    flex-direction: column;
  }
  .mobile-brand {
    display: block;
    padding: 16px 20px 12px;
    background: var(--color-surface);
  }
  .mobile-brand a {
    color: var(--color-text);
    text-decoration: none;
  }
  .toolbar-inner {
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
  }
  .verification-search {
    max-width: none;
    flex-basis: 100%;
  }
  .toolbar-actions {
    width: 100%;
    justify-content: flex-end;
    gap: 8px;
  }
  .toolbar-actions .ant-btn {
    height: 34px;
    padding-inline: 11px;
  }
  .verification-content {
    padding: 18px 16px 20px;
  }
  .page-heading h1 {
    font-size: 22px;
  }
  .verification-banner {
    align-items: flex-start;
    flex-wrap: wrap;
  }
  .banner-tags {
    width: 100%;
    margin-left: 44px;
  }
  .verification-card {
    padding: 14px;
  }
}
@media (max-width: 420px) {
  .summary-panel {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .summary-panel > div:nth-child(2) {
    align-items: flex-start;
  }
  .summary-note {
    grid-column: auto;
  }
  .banner-tags {
    margin-left: 0;
  }
}
</style>
