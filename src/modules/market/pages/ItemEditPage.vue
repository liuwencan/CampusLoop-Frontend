<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import {
  Alert,
  AutoComplete,
  Button,
  Form,
  FormItem,
  Input,
  InputNumber,
  Modal,
  Result,
  Select,
  Tag,
  message,
} from 'ant-design-vue'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  InfoCircleOutlined,
  PictureOutlined,
  PlusCircleOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import MarketSidebar from '@/modules/market/components/MarketSidebar.vue'
import MarketActionDialog from '@/modules/market/components/MarketActionDialog.vue'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import { useItemEdit } from '@/modules/market/composables/useItemEdit'
import {
  PUBLISH_CONDITIONS,
  PUBLISH_LIMITS,
  PUBLISH_RULES,
} from '@/modules/market/constants/publish'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import type { MarketView } from '@/modules/market/types/market.types'

const route = useRoute()
const router = useRouter()
const keyword = ref('')
const activeDialog = ref<'orders' | 'rules' | null>(null)
const previewUrl = ref('')
const fileInput = ref<HTMLInputElement>()
const editId = computed(() => String(route.params.id ?? 'IT-2026-084'))
const idLabel = computed(() =>
  editId.value.startsWith('IT-') ? editId.value : `IT-2026-${editId.value.padStart(3, '0')}`,
)
const {
  form,
  categories,
  images,
  loading,
  categoriesLoading,
  saving,
  saved,
  failure,
  loaded,
  imageError,
  uploading,
  dirty,
  load,
  addImages,
  removeImage,
  moveImage,
  save,
  imageAccept,
} = useItemEdit(editId.value)

function navigateMarket(view: MarketView): void {
  void router.push({ name: ROUTE_NAMES.market, query: view === 'market' ? {} : { view } })
}

function searchMarket(): void {
  void router.push({ name: ROUTE_NAMES.market, query: { keyword: keyword.value.trim() } })
}

function chooseFiles(event: Event): void {
  const target = event.target as HTMLInputElement
  addImages(Array.from(target.files ?? []))
  target.value = ''
}

async function submit(): Promise<void> {
  if (await save()) {
    message.success('商品信息已提交审核，审核通过后上架。')
    backToPublish()
  }
}

function confirmLeave(): Promise<boolean> | boolean {
  if (saving.value) return false
  if (!loaded.value) return true
  if (!dirty.value || saved.value) return true
  return new Promise((resolve) => {
    Modal.confirm({
      title: '离开编辑页面？',
      content: '当前修改尚未保存，离开后将不会保留。',
      okText: '确认离开',
      cancelText: '继续编辑',
      onOk: () => resolve(true),
      onCancel: () => resolve(false),
    })
  })
}

function backToPublish(): void {
  void router.push({ name: ROUTE_NAMES.account, query: { panel: 'listings' } })
}

onMounted(() => void load())
onBeforeRouteLeave(confirmLeave)
</script>

<template>
  <div class="edit-layout">
    <a class="skip-link" href="#edit-content">跳到编辑表单</a>
    <div class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar view="my-listings" @navigate="navigateMarket" @action="activeDialog = $event" />
    <div class="edit-workspace">
      <header class="edit-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="market-search"
            placeholder="搜索教材、数码、自行车或校内面交地点…"
            aria-label="搜索商品或校内面交地点"
            allow-clear
            @press-enter="searchMarket"
            ><template #prefix><SearchOutlined /></template
          ></Input>
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }">
              <Button type="primary"><PlusCircleOutlined /><span>发布闲置</span></Button>
            </RouterLink>
            <MarketUserMenu />
          </div>
        </div>
      </header>

      <main id="edit-content" class="edit-content" tabindex="-1">
        <div class="heading-row">
          <div>
            <div class="breadcrumb">
              <span>个人中心</span><span>›</span
              ><RouterLink :to="{ name: ROUTE_NAMES.account, query: { panel: 'listings' } }"
                >我的商品</RouterLink
              ><span>›</span><strong>编辑商品</strong>
            </div>
            <div class="title-line">
              <h1>编辑商品信息</h1>
              <Tag color="processing">商品编号 #{{ idLabel }}</Tag>
            </div>
          </div>
          <Button class="back-button" @click="backToPublish"
            ><ArrowLeftOutlined />返回我的商品</Button
          >
        </div>

        <Alert class="edit-notice" type="info" show-icon>
          <template #icon><InfoCircleOutlined /></template>
          <template #message>保存修改后，商品将重新进入审核队列，审核通过后重新上架。</template>
        </Alert>

        <div v-if="loading" class="loading-panel" role="status">正在加载商品信息…</div>
        <Result v-else-if="!loaded" status="error" title="商品加载失败" :sub-title="failure">
          <template #extra><Button type="primary" @click="load">重新加载</Button></template>
        </Result>
        <Form
          v-else
          class="edit-form"
          layout="vertical"
          :model="form"
          :rules="PUBLISH_RULES"
          :disabled="saving"
          :required-mark="false"
          @finish="submit"
        >
          <section class="edit-panel image-panel" aria-labelledby="images-heading">
            <div class="section-heading">
              <div>
                <h2 id="images-heading">商品实拍图 <span>（选填，最多 12 张）</span></h2>
                <p>第一张图片将作为封面展示，可删除旧图或继续添加新实拍图。</p>
              </div>
              <span class="image-count">{{ images.length }} / 12</span>
            </div>
            <div class="image-grid">
              <div
                v-for="(image, index) in images"
                :key="image.id"
                class="image-tile"
                :class="{ 'cover-tile': index === 0 }"
              >
                <button
                  class="image-preview"
                  type="button"
                  :aria-label="`预览图片 ${index + 1}`"
                  @click="previewUrl = image.url"
                >
                  <img :src="image.url" :alt="`商品实拍图 ${index + 1}`" />
                </button>
                <span v-if="index === 0" class="cover-badge">封面</span>
                <button
                  class="remove-image"
                  type="button"
                  :aria-label="`删除图片 ${index + 1}`"
                  @click="removeImage(image.id)"
                >
                  <CloseOutlined />
                </button>
                <span class="image-status">{{
                  image.status === 'uploading' ? `上传中 ${image.progress}%` : '已上传'
                }}</span>
                <div v-if="images.length > 1" class="reorder-actions">
                  <button
                    type="button"
                    :disabled="index === 0"
                    aria-label="上移图片"
                    @click="moveImage(index, index - 1)"
                  >
                    <ArrowLeftOutlined />
                  </button>
                  <button
                    type="button"
                    :disabled="index === images.length - 1"
                    aria-label="下移图片"
                    @click="moveImage(index, index + 1)"
                  >
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>
              <button
                v-if="images.length < 12"
                class="add-image"
                type="button"
                :disabled="saving"
                @click="fileInput?.click()"
              >
                <PictureOutlined /><span>添加图片</span>
              </button>
              <input
                ref="fileInput"
                class="file-input"
                type="file"
                multiple
                :accept="imageAccept"
                aria-label="添加商品图片"
                @change="chooseFiles"
              />
            </div>
            <p class="image-help">
              支持 JPG、PNG、WebP，单张不超过 10 MB。建议保留外观、细节及配件图片。
            </p>
            <p v-if="imageError" class="image-error" role="alert">{{ imageError }}</p>
          </section>

          <section class="edit-panel details-panel" aria-labelledby="details-heading">
            <h2 id="details-heading">商品信息</h2>
            <div class="form-grid">
              <FormItem name="title" class="full-width">
                <template #label
                  ><span>商品标题 <span class="required-hint">（必填）</span></span
                  ><span class="field-counter">{{ form.title.length }} / 60</span></template
                >
                <Input v-model:value="form.title" :maxlength="PUBLISH_LIMITS.title" />
              </FormItem>
              <FormItem name="categoryId" label="商品分类（必填）"
                ><Select
                  v-model:value="form.categoryId"
                  :options="categories"
                  :loading="categoriesLoading"
              /></FormItem>
              <FormItem name="condition" label="商品成色（必填）">
                <AutoComplete v-model:value="form.condition" :options="PUBLISH_CONDITIONS">
                  <Input :maxlength="PUBLISH_LIMITS.condition" placeholder="填写或选择成色" />
                </AutoComplete>
              </FormItem>
              <FormItem name="price" label="出售价格（元，保留两位小数）"
                ><InputNumber
                  v-model:value="form.price"
                  :min="0.01"
                  :precision="2"
                  :controls="false"
                  prefix="¥"
              /></FormItem>
              <FormItem name="location" label="校内面交地点（必填）"
                ><Input v-model:value="form.location" :maxlength="PUBLISH_LIMITS.location"
              /></FormItem>
              <FormItem
                name="description"
                class="full-width description-field"
                label="商品成色与配件描述（必填）"
                ><Input.TextArea
                  v-model:value="form.description"
                  :maxlength="PUBLISH_LIMITS.description"
                  :auto-size="{ minRows: 4, maxRows: 8 }"
                /><span class="description-counter"
                  >{{ form.description.length }} / 5000</span
                ></FormItem
              >
            </div>
          </section>
          <Alert v-if="failure" type="error" show-icon :message="failure" role="alert" />
          <div class="submit-bar">
            <span class="save-state"
              ><CheckCircleOutlined v-if="saved" />{{
                saved ? '已保存修改' : '修改后将重新进入审核队列'
              }}</span
            >
            <div class="submit-actions">
              <Button :disabled="saving" @click="backToPublish">取消</Button
              ><Button type="primary" html-type="submit" :loading="saving" :disabled="uploading">{{
                saving ? '保存中…' : '保存并提交审核'
              }}</Button>
            </div>
          </div>
        </Form>
      </main>
    </div>
    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
    <Modal :open="!!previewUrl" title="实拍图预览" :footer="null" @cancel="previewUrl = ''"
      ><img v-if="previewUrl" class="full-preview" :src="previewUrl" alt="商品实拍图放大预览"
    /></Modal>
  </div>
</template>

<style scoped>
.edit-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.edit-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.edit-toolbar {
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
.edit-content {
  width: 100%;
  padding: 27px 24px 36px;
  margin: 0 auto;
}
.heading-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
}
.breadcrumb {
  display: flex;
  gap: 12px;
  margin-bottom: 5px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.breadcrumb strong {
  color: var(--color-text);
  font-weight: 500;
}
.title-line {
  display: flex;
  align-items: center;
  gap: 12px;
}
h1 {
  font-family: var(--font-heading);
  font-size: 24px;
  line-height: 34px;
  font-weight: 600;
}
.title-line .ant-tag {
  margin: 0;
  border: 0;
  border-radius: 14px;
  font-size: 11px;
}
.back-button {
  height: 36px;
  font-size: 12px;
  box-shadow: none;
}
.edit-notice {
  margin-bottom: 20px;
  border-color: #9bd4f6;
  background: #e0f2fe;
  color: #0c4a6e;
  font-size: 12px;
}
.edit-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.edit-panel,
.submit-bar {
  padding: 22px 20px;
  border: 1px solid var(--color-border-soft);
  border-radius: 15px;
  background: var(--color-surface);
}
.section-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}
h2 {
  font-size: 16px;
  font-weight: 600;
}
.section-heading h2 span {
  font-size: 14px;
}
.section-heading p,
.image-help {
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.image-count {
  flex-shrink: 0;
  color: var(--color-primary);
  font: 12px var(--font-mono);
}
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 18px;
}
.image-tile,
.add-image {
  position: relative;
  width: 122px;
  height: 92px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}
.cover-tile {
  border: 2px solid var(--color-primary);
}
.image-preview {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: var(--color-surface-low);
  cursor: zoom-in;
}
.image-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cover-badge {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--color-primary);
  color: #fff;
  font-size: 10px;
}
.remove-image {
  position: absolute;
  top: 6px;
  right: 6px;
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--color-image-overlay);
  color: #fff;
  cursor: pointer;
}
.remove-image:hover {
  background: var(--color-error);
}
.image-status {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 3px 7px;
  background: var(--color-image-overlay);
  color: #fff;
  font-size: 10px;
}
.reorder-actions {
  position: absolute;
  top: 33px;
  right: 5px;
  display: flex;
  gap: 3px;
  opacity: 0;
}
.image-tile:hover .reorder-actions,
.image-tile:focus-within .reorder-actions {
  opacity: 1;
}
.reorder-actions button {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  color: #fff;
  background: var(--color-image-overlay);
  cursor: pointer;
}
.reorder-actions button:disabled {
  opacity: 0.4;
  cursor: default;
}
.add-image {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border-style: dashed;
  background: var(--color-surface-low);
  color: var(--color-primary);
  cursor: pointer;
}
.add-image .anticon {
  font-size: 22px;
}
.add-image span {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.add-image:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
}
.image-error {
  margin-top: 7px;
  color: var(--color-error);
  font-size: 12px;
}
.details-panel h2 {
  margin-bottom: 21px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 16px;
}
.full-width {
  grid-column: 1 / -1;
}
.form-grid .ant-form-item {
  min-width: 0;
  margin-bottom: 0;
}
.form-grid :deep(.ant-form-item-label) {
  padding-bottom: 5px;
}
.form-grid :deep(.ant-form-item-label > label) {
  width: 100%;
  height: auto;
  color: var(--color-text);
  font-size: 11px;
}
.field-counter {
  margin-left: auto;
  color: var(--color-text-secondary);
  font: 10px var(--font-mono);
}
.form-grid :deep(.ant-input),
.form-grid :deep(.ant-input-number),
.form-grid :deep(.ant-select-selector) {
  font-size: 12px;
}
.form-grid :deep(.ant-input) {
  min-height: 38px;
  padding: 8px 11px;
}
.form-grid :deep(.ant-select),
.form-grid :deep(.ant-input-number) {
  width: 100%;
}
.form-grid :deep(.ant-input-number-input) {
  height: 36px;
  font-family: var(--font-mono);
}
.form-grid :deep(.ant-select-selection-item),
.form-grid :deep(.ant-select-selection-placeholder) {
  line-height: 36px;
}
.description-field {
  position: relative;
}
.description-field :deep(textarea) {
  min-height: 88px;
  padding-bottom: 24px;
  resize: vertical;
}
.description-counter {
  position: absolute;
  right: 11px;
  bottom: 8px;
  color: var(--color-text-secondary);
  font: 10px var(--font-mono);
}
.submit-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-block: 14px;
}
.save-state {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.save-state .anticon {
  margin-right: 6px;
  color: var(--color-success);
}
.submit-actions {
  display: flex;
  gap: 10px;
}
.submit-actions .ant-btn {
  height: 36px;
  padding-inline: 18px;
  font-size: 12px;
  box-shadow: none;
}
.loading-panel {
  padding: 30px;
  border-radius: 15px;
  background: var(--color-surface);
  color: var(--color-text-secondary);
  text-align: center;
}
.full-preview {
  display: block;
  width: 100%;
  max-height: 70dvh;
  object-fit: contain;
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
@media (max-width: 767px) {
  .edit-layout {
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
    padding: 12px 16px;
    gap: 12px;
  }
  .market-search {
    order: 2;
    max-width: none;
    width: 100%;
  }
  .toolbar-actions {
    gap: 8px;
  }
  .toolbar-actions .ant-btn {
    padding-inline: 10px;
    font-size: 12px;
  }
  .edit-content {
    padding: 20px 16px 28px;
  }
  .heading-row {
    align-items: flex-start;
    flex-direction: column;
  }
  .back-button {
    align-self: flex-start;
  }
  .title-line {
    align-items: flex-start;
    flex-wrap: wrap;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
  .full-width {
    grid-column: auto;
  }
  .image-grid {
    gap: 10px;
  }
  .image-tile,
  .add-image {
    width: 112px;
    height: 84px;
  }
  .submit-bar {
    align-items: stretch;
    flex-direction: column;
  }
  .submit-actions .ant-btn {
    flex: 1;
  }
  .reorder-actions {
    opacity: 1;
  }
}
</style>
