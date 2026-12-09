<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Alert, Button, Empty, Input, Modal, Result, Skeleton } from 'ant-design-vue'
import {
  DeleteOutlined,
  HistoryOutlined,
  PlusCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue'
import { useAuthStore } from '@/modules/auth'
import { MarketActionDialog, MarketSidebar } from '@/modules/market'
import MarketUserMenu from '@/modules/market/components/MarketUserMenu.vue'
import BrandMark from '@/shared/components/base/BrandMark.vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import HistoryCard from '../components/HistoryCard.vue'
import { useHistory } from '../composables/useHistory'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const activeDialog = ref<'orders' | 'rules' | null>(null)
const clearOpen = ref(false)
const {
  keyword,
  records,
  visibleRecords,
  groups,
  isDemo,
  loading,
  clearing,
  failure,
  actionError,
  feedback,
  load,
  remove,
  clear,
} = useHistory()
keyword.value = typeof route.query.keyword === 'string' ? route.query.keyword : ''
const accountTarget = computed(() => ({
  name: auth.isAuthenticated ? ROUTE_NAMES.account : ROUTE_NAMES.login,
  query: auth.isAuthenticated ? {} : { redirect: route.fullPath },
}))
async function clearAll(): Promise<void> {
  if (await clear()) clearOpen.value = false
}
watch(
  () => auth.token,
  () => {
    clearOpen.value = false
  },
)
</script>

<template>
  <div class="history-layout">
    <a class="skip-link" href="#history-content">跳到浏览记录</a>
    <div class="mobile-brand">
      <RouterLink :to="{ name: ROUTE_NAMES.market }"><BrandMark compact /></RouterLink>
    </div>
    <MarketSidebar
      view="history"
      @navigate="router.push({ name: ROUTE_NAMES.market })"
      @action="activeDialog = $event"
    />
    <div class="history-workspace">
      <header class="history-toolbar">
        <div class="toolbar-inner">
          <Input
            v-model:value="keyword"
            class="history-search"
            placeholder="在浏览历史中搜索商品标题或面交地点..."
            aria-label="搜索浏览历史商品标题或面交地点"
            allow-clear
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
          <div class="toolbar-actions">
            <RouterLink :to="{ name: ROUTE_NAMES.publish }"
              ><Button type="primary"
                ><PlusCircleOutlined /><span>发布闲置</span></Button
              ></RouterLink
            >
            <MarketUserMenu />
          </div>
        </div>
      </header>
      <main id="history-content" class="history-content" tabindex="-1" :aria-busy="loading">
        <section class="history-heading" aria-labelledby="history-title">
          <div>
            <div class="heading-title">
              <h1 id="history-title">浏览历史</h1>
              <span v-if="!loading && !failure" class="count-badge" role="status"
                >共 {{ records.length }} 条</span
              >
            </div>
            <p>
              {{
                isDemo
                  ? '按最近浏览时间倒序展示，支持删除单条记录或一键清空全部记录。'
                  : '按最近浏览顺序展示，当前支持一键清空全部记录。'
              }}
            </p>
          </div>
          <Button
            class="clear-button"
            :disabled="loading || clearing || !!failure || !records.length"
            @click="clearOpen = true"
            ><DeleteOutlined />清空全部历史</Button
          >
        </section>
        <p class="screen-reader-status" role="status">{{ feedback }}</p>
        <Alert
          v-if="actionError && !clearOpen"
          class="feedback-alert"
          type="error"
          show-icon
          :message="actionError"
          closable
          @close="actionError = ''"
        />
        <section v-if="loading" class="loading-panel" aria-label="正在加载浏览历史">
          <Skeleton v-for="index in 3" :key="index" active avatar :paragraph="{ rows: 1 }" />
        </section>
        <section v-else-if="failure" class="empty-panel" role="alert">
          <Result status="warning" title="浏览历史加载失败" :sub-title="failure"
            ><template #extra
              ><Button type="primary" @click="load"><ReloadOutlined />重新加载</Button></template
            ></Result
          >
        </section>
        <div v-else-if="visibleRecords.length" class="history-sections" aria-label="浏览历史列表">
          <section
            v-for="group in groups"
            :key="group.key"
            class="history-group"
            :aria-labelledby="`history-group-${group.key}`"
          >
            <div class="group-heading">
              <h2 :id="`history-group-${group.key}`">{{ group.label }}</h2>
              <span>{{ group.records.length }} 条记录</span>
            </div>
            <div class="history-list">
              <HistoryCard
                v-for="record in group.records"
                :key="record.id"
                :record="record"
                :busy="clearing"
                @remove="remove"
              />
            </div>
          </section>
        </div>
        <section v-else class="empty-panel" aria-label="暂无浏览记录">
          <Empty>
            <template #image
              ><span class="empty-history"><HistoryOutlined /></span
            ></template>
            <template #description
              ><h2>{{ records.length ? '没有找到相关浏览记录' : '暂无浏览历史记录' }}</h2>
              <p>
                {{
                  records.length
                    ? '换个关键词试试，或清除搜索条件。'
                    : '浏览过的校园闲置商品会按时间顺序保存在这里，方便随时回看。'
                }}
              </p></template
            >
            <div class="empty-actions">
              <Button v-if="keyword" @click="keyword = ''">清除搜索</Button
              ><RouterLink :to="{ name: ROUTE_NAMES.market }"
                ><Button type="primary">前往市场首页</Button></RouterLink
              >
            </div>
          </Empty>
        </section>
        <p v-if="isDemo" class="preview-note">
          当前为示例浏览历史，仅在本次浏览中保留。<RouterLink :to="accountTarget"
            >登录查看我的历史</RouterLink
          >
        </p>
      </main>
    </div>
    <MarketActionDialog :action="activeDialog" @close="activeDialog = null" />
    <Modal
      v-model:open="clearOpen"
      title="清空浏览历史"
      ok-text="清空全部历史"
      cancel-text="取消"
      :confirm-loading="clearing"
      :closable="!clearing"
      :mask-closable="!clearing"
      :keyboard="!clearing"
      :cancel-button-props="{ disabled: clearing }"
      @ok="clearAll"
    >
      <p>确定清空全部 {{ records.length }} 条浏览记录吗？清空后无法恢复。</p>
      <Alert v-if="actionError" class="modal-error" type="error" :message="actionError" show-icon />
    </Modal>
  </div>
</template>

<style scoped>
.history-layout {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100dvh;
}
.history-workspace {
  min-width: 0;
}
.mobile-brand {
  display: none;
}
.history-toolbar {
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
  padding: 12px 24px;
}
.history-search {
  max-width: 580px;
  min-height: 40px;
  padding-inline: 15px;
  border-radius: 24px;
  background: var(--color-surface-low);
}
.history-search :deep(.ant-input) {
  background: transparent;
  font-size: 13px;
}
.history-search :deep(.ant-input::placeholder) {
  color: var(--color-text-secondary);
}
.history-search :deep(.ant-input-prefix) {
  margin-right: 10px;
  color: var(--color-text-secondary);
}
.toolbar-actions {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
}
.toolbar-actions .ant-btn {
  height: 36px;
  font-size: 13px;
  box-shadow: none;
}
.history-content {
  width: 100%;
  margin: 0 auto;
  padding: 24px;
}
.history-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}
.heading-title {
  display: flex;
  align-items: center;
  gap: 12px;
}
h1 {
  font: 600 24px/34px var(--font-heading);
}
.count-badge {
  padding: 1px 10px;
  border-radius: 20px;
  color: var(--color-primary);
  background: var(--color-primary-surface);
  font-size: 12px;
  line-height: 20px;
}
.history-heading p {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.clear-button {
  flex-shrink: 0;
  height: 36px;
  font-size: 13px;
  box-shadow: none;
}
.history-sections {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.history-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.group-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.group-heading h2 {
  font-size: 15px;
  font-weight: 600;
}
.group-heading span {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.loading-panel {
  display: grid;
  gap: 36px;
  padding: 24px;
  border-radius: 16px;
  background: var(--color-surface);
}
.empty-panel {
  display: grid;
  place-items: center;
  min-height: 330px;
  padding: 48px 24px;
  border: 1px solid var(--color-border-soft);
  border-radius: 16px;
  background: var(--color-surface);
}
.empty-panel :deep(.ant-empty-image) {
  height: 64px;
}
.empty-history {
  display: inline-grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  color: var(--color-text-secondary);
  background: var(--color-surface-low);
  font-size: 28px;
}
.empty-panel h2 {
  color: var(--color-text);
  font-size: 18px;
}
.empty-panel p {
  max-width: 460px;
  margin: 6px auto 20px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
.preview-note {
  margin-top: 24px;
  color: var(--color-text-secondary);
  font-size: 12px;
  text-align: center;
}
.feedback-alert {
  margin-bottom: 20px;
}
.modal-error {
  margin-top: 16px;
}
.screen-reader-status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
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
  .history-layout {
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
  .history-search {
    flex-basis: 100%;
    max-width: none;
  }
  .toolbar-actions {
    width: 100%;
    justify-content: flex-end;
    gap: 8px;
  }
  .history-content {
    padding: 22px 16px;
  }
  .history-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }
  .clear-button {
    align-self: flex-end;
  }
  .preview-note {
    font-size: 11px;
    line-height: 20px;
  }
}
</style>
