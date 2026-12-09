import { request } from '@/services/http/client'
import type { BrowseHistoryDto } from './history.dto'

const HISTORY_PATH = '/business/users/me/browse-history'

export const historyApi = {
  list: () => request<BrowseHistoryDto[]>({ method: 'GET', url: HISTORY_PATH }),
  clear: () => request<void>({ method: 'DELETE', url: HISTORY_PATH }),
}
