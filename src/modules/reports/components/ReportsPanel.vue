<script setup lang="ts">
import { Alert, Button, Empty, Pagination, Skeleton, Tag } from 'ant-design-vue'
import { DownOutlined, UpOutlined } from '@ant-design/icons-vue'
import { REPORT_PAGE_SIZE, useReports } from '../composables/useReports'
import { REPORT_FILTERS } from '../model/report.mapper'

const {
  filter,
  page,
  total,
  records,
  loading,
  failure,
  expandedId,
  detailLoading,
  detailFailure,
  selectFilter,
  load,
  expand,
  collapse,
} = useReports()
</script>

<template>
  <section id="reports-content" aria-label="我的举报" :aria-busy="loading">
    <header class="reports-toolbar">
      <div class="report-tabs" role="group" aria-label="举报状态筛选">
        <Button
          v-for="tab in REPORT_FILTERS"
          :key="tab.value"
          :type="filter === tab.value ? 'primary' : 'text'"
          :aria-pressed="filter === tab.value"
          @click="selectFilter(tab.value)"
          >{{ tab.label }}</Button
        >
      </div>
      <span v-if="!loading && !failure" role="status">共 {{ total }} 条举报</span>
    </header>
    <div v-if="loading" class="report-surface" aria-label="正在加载举报记录">
      <Skeleton active />
    </div>
    <Alert v-else-if="failure" type="error" :message="failure" show-icon>
      <template #action><Button size="small" @click="load">重新加载</Button></template>
    </Alert>
    <div v-else-if="!records.length" class="report-surface empty-reports">
      <Empty
        :image="Empty.PRESENTED_IMAGE_SIMPLE"
        :description="filter === 'ALL' ? '暂无举报记录' : '该状态下暂无举报记录'"
      />
    </div>
    <div v-else class="reports-list">
      <article v-for="record in records" :key="record.id" class="report-surface">
        <header class="report-heading">
          <h2>{{ record.target }}</h2>
          <Tag :color="record.state.color">{{ record.state.label }}</Tag>
          <span class="submitted">{{ record.submitted }} 提交</span>
        </header>
        <div class="report-summary">
          <p class="reason" :class="{ truncated: expandedId !== record.id }">{{ record.reason }}</p>
          <Button
            type="text"
            size="small"
            :aria-expanded="expandedId === record.id"
            @click="expandedId === record.id ? collapse() : expand(record.id)"
          >
            <template v-if="expandedId === record.id">收起详情<UpOutlined /></template>
            <template v-else>查看详情<DownOutlined /></template>
          </Button>
        </div>
        <div v-if="expandedId === record.id" class="report-detail" :aria-busy="detailLoading">
          <Skeleton v-if="detailLoading" active :title="false" :paragraph="{ rows: 2 }" />
          <Alert v-else-if="detailFailure" type="error" :message="detailFailure" show-icon>
            <template #action
              ><Button size="small" @click="expand(record.id)">重试</Button></template
            >
          </Alert>
          <template v-else>
            <div class="detail-meta">
              <span>举报编号 #{{ record.id }}</span>
              <span v-if="record.handled">处理时间 {{ record.handled }}</span>
            </div>
            <h3>管理员处理意见</h3>
            <p>{{ record.result }}</p>
          </template>
        </div>
      </article>
      <Pagination
        v-if="total > REPORT_PAGE_SIZE"
        v-model:current="page"
        :page-size="REPORT_PAGE_SIZE"
        :total="total"
        :show-size-changer="false"
        responsive
      />
    </div>
  </section>
</template>

<style scoped>
.reports-toolbar,
.report-tabs,
.report-heading,
.report-summary,
.detail-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.reports-toolbar,
.submitted,
.detail-meta {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.reports-toolbar {
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--color-border-soft);
  margin-bottom: 14px;
}
.report-tabs {
  gap: 8px;
}
.report-tabs .ant-btn {
  height: 32px;
  padding-inline: 16px;
  border-radius: 20px;
  font-size: 12px;
  box-shadow: none;
}
.report-tabs .ant-btn-text {
  background: var(--color-surface-low);
  color: var(--color-text-secondary);
}
.reports-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}
.report-surface {
  padding: 18px 20px;
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  border-radius: 14px;
}
.empty-reports {
  display: grid;
  place-items: center;
  min-height: 300px;
}
.report-heading h2 {
  font-size: 15px;
}
.report-heading .ant-tag {
  border: 0;
  border-radius: 12px;
  margin: 0;
}
.submitted {
  margin-left: auto;
}
.report-summary {
  margin-top: 10px;
  flex-wrap: nowrap;
  align-items: flex-start;
}
.report-summary .ant-btn {
  flex-shrink: 0;
  color: var(--color-primary);
  font-size: 13px;
}
.report-surface p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.75;
}
.reason {
  flex: 1;
  min-width: 0;
}
.truncated {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.report-detail {
  border-top: 1px solid var(--color-border-soft);
  padding-top: 14px;
  margin-top: 14px;
}
.report-detail h3 {
  margin: 12px 0 4px;
  font-size: 14px;
}
.ant-pagination {
  justify-self: end;
}
@media (max-width: 767px) {
  .report-tabs {
    gap: 4px;
  }
  .report-tabs .ant-btn {
    padding-inline: 9px;
  }
  .report-surface {
    padding: 14px;
  }
  .submitted {
    width: 100%;
  }
  .report-summary {
    flex-direction: column;
    gap: 6px;
  }
  .report-summary .ant-btn {
    align-self: flex-end;
  }
  .reason {
    flex: auto;
    max-width: 100%;
  }
}
</style>
