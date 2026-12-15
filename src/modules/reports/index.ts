import { defineAsyncComponent } from 'vue'

export { default as ReportButton } from './components/ReportButton.vue'
export { toReportRecord } from './model/report.mapper'
export const ReportsPanel = defineAsyncComponent(() => import('./components/ReportsPanel.vue'))
