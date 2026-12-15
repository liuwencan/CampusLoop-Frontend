export type ReportStatusDto = 'PENDING' | 'RESOLVED' | 'REJECTED'

export interface CreateReportDto {
  targetType: 'ITEM' | 'USER' | 'ORDER'
  targetId: number
  reason: string
}

export interface ReportQueryDto {
  pageNo: number
  pageSize: number
  status?: ReportStatusDto
}

export interface ReportDto extends CreateReportDto {
  id: number
  reporterId: number
  status: ReportStatusDto
  handleReason: string | null
  handledAt: string | null
  createdAt: string
  updatedAt: string
}
