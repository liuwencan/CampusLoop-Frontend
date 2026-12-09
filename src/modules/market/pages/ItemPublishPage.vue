<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import {
  Alert,
  Button,
  Form,
  FormItem,
  Input,
  InputNumber,
  Modal,
  Result,
  Select,
  Tag,
  type FormInstance,
} from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  PlusCircleOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore, verificationLabel } from '@/modules/auth'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketActionDialog from '@/modules/market/components/MarketActionDialog.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import PublishImageUploader from '@/modules/market/components/PublishImageUploader.vue'
import {
  CONTACT_OPTIONS,
  PUBLISH_CONDITIONS,
  PUBLISH_LIMITS,
  PUBLISH_RULES,
} from '@/modules/market/constants/publish'
import { useItemPublish } from '@/modules/market/composables/useItemPublish'
import type { MarketView } from '@/modules/market/types/market.types'

const auth = useAuthStore()
const router = useRouter()
const formRef = ref<FormInstance>()
const keyword = ref('')
const activeDialog = ref<'orders' | 'rules' | null>(null)
const previewOpen = ref(false)
const {
  form,
  categories,
  categoriesLoading,
  categoryError,
  images,
  imageError,
  failure,
  submitting,
  published,
  eligible,
  uploading,
  dirty,
  loadCategories,
  addImages,
  uploadImage,
  removeImage,
  moveImage,
  submit,
  reset,
} = useItemPublish()

const certificationTitle = computed(() => {
  if (!auth.isAuthenticated) return '登录并完成双认证后方可提交发布'
  if (auth.user?.accountStatus !== 'ACTIVE') return '当前账号受限，暂时无法发布商品'
  return eligible.value ? '双认证已通过，可以发布闲置商品' : '需完成双认证后方可提交发布'
})
const certificationDescription = computed(() =>
  eligible.value
    ? '你已完成校园身份与实名认证。上传清晰实拍图，提交后由管理员审核上架。'
    : '为保障校内交易安全，发布商品与上传图片前需同时通过校园身份和实名认证。你可以先填写商品信息。',
)
const previewCategory = computed(
  () => categories.value.find((category) => category.value === form.categoryId)?.label,
)

function navigateMarket(view: MarketView): void {
  void router.push({ name: ROUTE_NAMES.market, query: view === 'market' ? {} : { view } })
}
function searchMarket(): void {
  void router.push({ name: ROUTE_NAMES.market, query: { keyword: keyword.value.trim() } })
}
function confirmLeave(): Promise<boolean> | boolean {
  if (!dirty.value) return true
  if (submitting.value) return false
  return new Promise((resolve) => {
    Modal.confirm({
      title: '离开发布页面？',
      content: '当前填写的商品信息和图片尚未提交，离开后将不会保留。',
      okText: '确认离开',
      cancelText: '继续编辑',
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    })
  })
}
function beforeUnload(event: BeforeUnloadEvent): void {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
function publishAnother(): void {
  reset()
  formRef.value?.clearValidate()
}
onBeforeRouteLeave(confirmLeave)
onMounted(() => {
  void loadCategories()
  window.addEventListener('beforeunload', beforeUnload)
})
onUnmounted(() => window.removeEventListener('beforeunload', beforeUnload))
</script>

<template>
  <div class="publish-layout">
    <a class="skip-link" href="#publish-content">跳到发布表单</a>
    <div class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar view="publish" @navigate="navigateMarket" @action="activeDialog = $event" />
    <div class="publish-workspace">
      <header class="publish-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="market-search"
            placeholder="搜索教材、数码、自行车或校内面交地点…"
            aria-label="搜索商品或校内面交地点"
            allow-clear
            @press-enter="searchMarket"
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
          <div class="toolbar-actions">
            <Button type="primary" @click="router.push({ name: ROUTE_NAMES.publish })"
              ><PlusCircleOutlined /><span>发布闲置</span></Button
            >
            <MarketUserMenu />
          </div>
        </div>
      </header>
      <main id="publish-content" class="publish-content" tabindex="-1">
        <div class="page-heading">
          <div>
            <h1>发布闲置商品</h1>
            <p>上传清晰实拍图并填写校内面交信息，提交后由管理员审核上架。</p>
          </div>
          <Button v-if="!published" class="preview-button" type="text" @click="previewOpen = true"
            ><EyeOutlined />预览商品</Button
          >
        </div>

        <section v-if="published" class="publish-panel success-panel" aria-live="polite">
          <Result
            status="success"
            :title="published.pendingReview ? '商品已提交，等待审核' : '商品已保存'"
            :sub-title="`商品编号：${published.id}。${published.pendingReview ? '审核通过后将在市场上架，请勿重复提交。' : '请留意商品审核状态。'}`"
          >
            <template #extra
              ><Button @click="navigateMarket('market')">返回市场</Button
              ><Button type="primary" @click="publishAnother"
                ><PlusCircleOutlined />再发布一件</Button
              ></template
            >
          </Result>
          <p class="submitted-title">{{ published.title }}</p>
        </section>

        <template v-else>
          <section
            class="certification-banner"
            :class="{ verified: eligible }"
            aria-label="发布身份认证要求"
          >
            <div class="certification-icon"><SafetyCertificateOutlined /></div>
            <div class="certification-content">
              <div class="certification-heading">
                <h2>{{ certificationTitle }}</h2>
                <Tag :color="auth.user?.campusVerification === 'VERIFIED' ? 'success' : 'default'"
                  >校园身份：{{ verificationLabel(auth.user?.campusVerification ?? null) }}</Tag
                >
                <Tag :color="auth.user?.realVerification === 'VERIFIED' ? 'success' : 'default'"
                  >实名认证：{{ verificationLabel(auth.user?.realVerification ?? null) }}</Tag
                >
              </div>
              <p>{{ certificationDescription }}</p>
              <RouterLink
                v-if="!eligible"
                :to="{
                  name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login,
                  query: auth.isAuthenticated ? {} : { redirect: '/market/publish' },
                }"
                ><Button type="primary" size="small"
                  >{{ auth.isAuthenticated ? '查看认证状态' : '前往登录 / 注册'
                  }}<ArrowRightOutlined /></Button
              ></RouterLink>
            </div>
            <CheckCircleOutlined v-if="eligible" class="verified-mark" />
          </section>

          <Form
            ref="formRef"
            class="publish-form"
            layout="vertical"
            :model="form"
            :rules="PUBLISH_RULES"
            :disabled="submitting"
            :required-mark="false"
            scroll-to-first-error
            @finish="submit"
          >
            <PublishImageUploader
              :images="images"
              :disabled="!eligible || submitting"
              :busy="submitting"
              :error="imageError"
              @add="addImages"
              @remove="removeImage"
              @retry="uploadImage"
              @move="moveImage"
            />

            <section class="publish-panel details-panel" aria-labelledby="details-heading">
              <h2 id="details-heading">商品信息</h2>
              <div class="form-grid">
                <FormItem name="title" class="full-width">
                  <template #label
                    ><span>商品标题<span class="required-hint">（必填）</span></span
                    ><span class="field-counter"
                      >{{ form.title.length }} / {{ PUBLISH_LIMITS.title }}</span
                    ></template
                  >
                  <Input
                    v-model:value="form.title"
                    :maxlength="PUBLISH_LIMITS.title"
                    placeholder="例如：复古微单相机 35mm 定焦 快门两千次"
                  />
                </FormItem>
                <FormItem
                  name="categoryId"
                  label="商品分类（必填）"
                  :help="categoryError || undefined"
                  :validate-status="categoryError ? 'error' : undefined"
                >
                  <Select
                    v-model:value="form.categoryId"
                    :options="categories"
                    placeholder="请选择商品分类"
                    :loading="categoriesLoading"
                    :disabled="categoriesLoading || !!categoryError || submitting"
                  />
                  <Button
                    v-if="categoryError"
                    class="retry-categories"
                    type="link"
                    size="small"
                    :loading="categoriesLoading"
                    @click="loadCategories"
                    >重新加载分类</Button
                  >
                </FormItem>
                <FormItem name="condition" label="商品成色（必填）"
                  ><Select
                    v-model:value="form.condition"
                    :options="PUBLISH_CONDITIONS"
                    placeholder="请选择商品成色"
                /></FormItem>
                <FormItem name="price" label="出售价格（元，保留两位小数）"
                  ><InputNumber
                    v-model:value="form.price"
                    :min="0.01"
                    :precision="2"
                    :step="0.01"
                    :controls="false"
                    prefix="¥"
                    placeholder="0.00"
                /></FormItem>
                <FormItem name="location" label="校内面交地点（必填）"
                  ><Input
                    v-model:value="form.location"
                    :maxlength="PUBLISH_LIMITS.location"
                    placeholder="例如：紫金港 · 东区教学楼一楼大厅"
                /></FormItem>
                <FormItem name="contactVisibility" label="联系方式可见范围"
                  ><Select v-model:value="form.contactVisibility" :options="CONTACT_OPTIONS"
                /></FormItem>
                <FormItem
                  name="description"
                  label="详细描述（必填）"
                  class="full-width description-field"
                  extra="请勿在描述中公开身份证号、手机号或微信号等个人敏感信息。"
                >
                  <Input.TextArea
                    v-model:value="form.description"
                    :maxlength="PUBLISH_LIMITS.description"
                    :auto-size="{ minRows: 4, maxRows: 10 }"
                    placeholder="描述购买时间、使用频率、配件情况及可面交时间段…"
                  />
                  <span class="description-counter"
                    >{{ form.description.length }} / {{ PUBLISH_LIMITS.description }}</span
                  >
                </FormItem>
              </div>
            </section>
            <Alert v-if="failure" type="error" show-icon :message="failure" role="alert" />
            <div class="publish-panel submit-bar">
              <p><ClockCircleOutlined />提交后商品将进入待审核状态，审核通过后自动在市场上架。</p>
              <div class="submit-actions">
                <Button :disabled="submitting" @click="navigateMarket('market')">取消</Button
                ><Button
                  type="primary"
                  html-type="submit"
                  :disabled="!eligible || uploading || !!categoryError || categoriesLoading"
                  :loading="submitting"
                  >{{ uploading ? '图片上传中…' : '保存并提交审核' }}</Button
                >
              </div>
            </div>
          </Form>
        </template>
      </main>
    </div>
    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
    <Modal v-model:open="previewOpen" title="商品发布预览" :footer="null" :width="520">
      <div class="item-preview">
        <img v-if="images[0]" :src="images[0].url" alt="商品封面预览" />
        <div v-else class="preview-empty">
          <EyeOutlined /><span>上传实拍图后，这里会展示商品封面</span>
        </div>
        <div class="preview-price">¥ {{ form.price?.toFixed(2) || '0.00' }}</div>
        <h2>{{ form.title.trim() || '你的闲置好物标题' }}</h2>
        <div class="preview-tags">
          <Tag v-if="previewCategory">{{ previewCategory }}</Tag><Tag v-if="form.condition">{{
            form.condition
          }}</Tag
          ><Tag>校内面交</Tag>
        </div>
        <p>{{ form.location.trim() || '待填写校内面交地点' }}</p>
        <p class="preview-description">
          {{ form.description.trim() || '写下商品的使用情况、配件和细节，让同学更了解你的好物。' }}
        </p>
        <Alert
          type="info"
          show-icon
          message="这是发布效果预览。提交并审核通过后，商品才会在市场展示。"
        />
        <Button class="continue-editing" block @click="previewOpen = false"
          ><ArrowLeftOutlined />继续编辑</Button
        >
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.publish-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.publish-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.publish-toolbar {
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
  padding: 14px 24px;
}
.market-search {
  max-width: 580px;
  min-height: 40px;
  padding-inline: 15px;
  border-radius: 24px;
  background: var(--color-surface-low);
}
.market-search :deep(.ant-input) {
  background: transparent;
  font-size: 13px;
}
.market-search :deep(.ant-input-prefix) {
  margin-right: 10px;
  color: var(--color-text-secondary);
}
.toolbar-actions {
  display: flex;
  gap: 12px;
  flex-shrink: 0;
}
.toolbar-actions .ant-btn {
  height: 38px;
  padding-inline: 16px;
  font-size: 13px;
  box-shadow: none;
}
.toolbar-actions a .ant-btn {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.publish-content {
  width: 100%;
  padding: 26px 24px 24px;
  margin: 0 auto;
}
.page-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}
h1 {
  font-family: var(--font-heading);
  font-size: 24px;
  line-height: 34px;
  font-weight: 600;
}
.page-heading p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.preview-button {
  flex-shrink: 0;
  height: 30px;
  padding-inline: 12px;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 12px;
}
.certification-banner {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 22px 20px;
  margin-bottom: 24px;
  border: 1px solid var(--color-warning-border);
  border-radius: 16px;
  background: var(--color-warning-surface);
  color: var(--color-warning-text);
}
.certification-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-warning);
  font-size: 20px;
}
.certification-content {
  flex: 1;
  min-width: 0;
}
.certification-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.certification-heading h2 {
  font-size: 15px;
  font-weight: 600;
  margin-right: 2px;
}
.certification-heading .ant-tag {
  margin: 0;
  border: 0;
  border-radius: 20px;
  font-size: 11px;
}
.certification-content p {
  margin-top: 6px;
  font-size: 12px;
  line-height: 21px;
}
.certification-content .ant-btn {
  height: 34px;
  margin-top: 12px;
  padding-inline: 14px;
  font-size: 12px;
  box-shadow: none;
}
.verified {
  background: var(--color-success-surface);
  border-color: var(--color-success-border);
  color: var(--color-success-text);
}
.verified .certification-icon,
.verified-mark {
  color: var(--color-success);
}
.verified-mark {
  align-self: center;
  font-size: 24px;
}
.publish-form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.publish-panel {
  padding: 24px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.details-panel h2 {
  margin-bottom: 24px;
  font-size: 18px;
  font-weight: 600;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}
.form-grid .ant-form-item {
  margin-bottom: 0;
  min-width: 0;
}
.full-width {
  grid-column: 1 / -1;
}
.form-grid :deep(.ant-form-item-label) {
  padding-bottom: 6px;
}
.form-grid :deep(.ant-form-item-label > label) {
  width: 100%;
  height: auto;
  color: var(--color-text);
  font-size: 12px;
}
.field-counter {
  margin-left: auto;
  color: var(--color-text-secondary);
  font: 11px var(--font-mono);
}
.form-grid :deep(.ant-input),
.form-grid :deep(.ant-input-number),
.form-grid :deep(.ant-select-selector) {
  font-size: 13px;
}
.form-grid :deep(.ant-input) {
  min-height: 44px;
  padding: 10px 14px;
}
.form-grid :deep(.ant-select),
.form-grid :deep(.ant-input-number),
.form-grid :deep(.ant-input-number-affix-wrapper) {
  width: 100%;
}
.form-grid :deep(.ant-input-number) {
  padding-inline: 3px;
}
.form-grid :deep(.ant-input-number-input) {
  height: 42px;
  font-family: var(--font-mono);
}
.form-grid :deep(.ant-input-number-prefix) {
  padding-left: 10px;
}
.form-grid :deep(.ant-select-selection-item),
.form-grid :deep(.ant-select-selection-placeholder) {
  line-height: 42px;
}
.form-grid :deep(.ant-form-item-extra) {
  margin-top: 7px;
  min-height: 0;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.form-grid :deep(.ant-form-item-explain-error) {
  margin-top: 4px;
  font-size: 12px;
}
.retry-categories {
  padding-left: 0;
  font-size: 12px;
}
.description-field {
  position: relative;
}
.description-counter {
  display: block;
  margin-top: 6px;
  text-align: right;
  color: var(--color-text-secondary);
  font: 10px var(--font-mono);
}
.submit-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 20px;
}
.submit-bar p {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.submit-bar p .anticon {
  margin-top: 4px;
  color: var(--color-primary);
}
.submit-actions {
  display: flex;
  gap: 12px;
  flex-shrink: 0;
}
.submit-actions .ant-btn {
  height: 38px;
  padding-inline: 18px;
  font-size: 13px;
  box-shadow: none;
}
.submit-actions > .ant-btn:first-child {
  background: var(--color-surface-low);
}
.success-panel {
  margin-top: 24px;
}
.submitted-title {
  padding-bottom: 24px;
  text-align: center;
  color: var(--color-text-secondary);
  overflow-wrap: anywhere;
}
.skip-link {
  position: fixed;
  top: -100px;
  left: 16px;
  z-index: 100;
  padding: 8px 16px;
  background: var(--color-surface);
}
.skip-link:focus {
  top: 8px;
}
.item-preview {
  padding-top: 12px;
}
.item-preview > img,
.preview-empty {
  width: 100%;
  height: 270px;
  object-fit: cover;
  border-radius: 12px;
}
.preview-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
  font-size: 12px;
}
.preview-empty .anticon {
  font-size: 32px;
  color: var(--color-primary);
}
.preview-price {
  margin-block: 16px 6px;
  color: var(--color-primary);
  font: 24px var(--font-mono);
}
.item-preview h2 {
  font-size: 20px;
  overflow-wrap: anywhere;
}
.preview-tags {
  margin-block: 12px;
}
.item-preview p {
  color: var(--color-text-secondary);
  font-size: 13px;
}
.preview-description {
  margin-block: 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.continue-editing {
  margin-top: 16px;
}
@media (min-width: 768px) and (max-width: 1150px) {
  .publish-layout {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  .toolbar-inner {
    gap: 16px;
  }
  .toolbar-actions {
    gap: 8px;
  }
  .toolbar-actions .ant-btn {
    padding-inline: 10px;
  }
  .submit-bar {
    flex-wrap: wrap;
  }
  .submit-actions {
    margin-left: auto;
  }
}
@media (max-width: 767px) {
  .publish-layout {
    display: flex;
    flex-direction: column;
  }
  .mobile-brand {
    display: block;
    padding: 16px 20px 12px;
    background: var(--color-surface);
  }
  .mobile-brand a {
    text-decoration: none;
    color: var(--color-text);
  }
  .toolbar-inner {
    padding: 12px 16px;
    gap: 12px;
    flex-wrap: wrap;
  }
  .market-search {
    max-width: none;
    flex-basis: 100%;
  }
  .toolbar-actions {
    width: 100%;
    justify-content: flex-end;
  }
  .toolbar-actions .ant-btn {
    height: 34px;
  }
  .publish-content {
    padding: 22px 16px;
  }
  .page-heading {
    align-items: flex-start;
    flex-wrap: wrap;
    margin-bottom: 20px;
    gap: 12px;
  }
  h1 {
    font-size: 22px;
  }
  .certification-banner {
    padding: 16px;
    gap: 12px;
    margin-bottom: 20px;
  }
  .certification-heading h2 {
    width: 100%;
    font-size: 14px;
  }
  .certification-icon {
    width: 32px;
    height: 32px;
    font-size: 17px;
  }
  .publish-panel {
    padding: 18px 16px;
  }
  .publish-form {
    gap: 20px;
  }
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .details-panel h2 {
    margin-bottom: 20px;
    font-size: 16px;
  }
  .submit-bar {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
  }
  .submit-actions {
    justify-content: flex-end;
    gap: 10px;
  }
  .submit-actions .ant-btn {
    flex: 1;
    padding-inline: 12px;
  }
}
</style>
