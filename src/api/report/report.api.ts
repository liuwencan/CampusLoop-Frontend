import { request, requestPage } from '@/services/http/client'
import type { CreateReportDto, ReportDto, ReportQueryDto } from './report.dto'

const REPORTS_PATH = '/business/reports'

export const reportApi = {
  create: (data: CreateReportDto) =>
    request<ReportDto>({ method: 'POST', url: REPORTS_PATH, data }),
  list: (params: ReportQueryDto, signal?: AbortSignal) =>
    requestPage<ReportDto>({ method: 'GET', url: REPORTS_PATH, params, signal }),
  detail: (id: number, signal?: AbortSignal) =>
    request<ReportDto>({ method: 'GET', url: REPORTS_PATH + '/' + id, signal }),
}
