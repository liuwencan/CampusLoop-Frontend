<script setup lang="ts">
import { Button, Empty, Result, Skeleton } from 'ant-design-vue'
import { HistoryOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { ROUTE_NAMES } from '@/shared/constants/routes'
import HistoryCard from './HistoryCard.vue'
import { useHistory } from '../composables/useHistory'

const { groups, loading, clearing, failure, feedback, load, remove } = useHistory()
</script>

<template>
  <section id="history-content" aria-label="浏览记录" :aria-busy="loading">
    <p class="screen-reader-status" role="status">{{ feedback }}</p>
    <section v-if="loading" class="loading-panel" aria-label="正在加载浏览记录">
      <Skeleton v-for="index in 3" :key="index" active avatar :paragraph="{ rows: 1 }" />
    </section>
    <section v-else-if="failure" class="empty-panel" role="alert">
      <Result status="warning" title="浏览记录加载失败" :sub-title="failure"
        ><template #extra
          ><Button type="primary" @click="load"><ReloadOutlined />重新加载</Button></template
        ></Result
      >
    </section>
    <div v-else-if="groups.length" class="history-sections" aria-label="浏览记录列表">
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
        <template #description>
          <h2>暂无浏览记录</h2>
          <p>浏览过的校园闲置商品会按时间顺序保存在这里，方便随时回看。</p>
        </template>
        <RouterLink :to="{ name: ROUTE_NAMES.market }">
          <Button type="primary">前往市场首页</Button>
        </RouterLink>
      </Empty>
    </section>
  </section>
</template>

<style scoped>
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
.screen-reader-status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
