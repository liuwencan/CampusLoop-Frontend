import { request, requestPage } from '@/services/http/client'
import type {
  CreateItemDto,
  ImageUploadDto,
  ItemCategoryDto,
  ItemDetailDto,
  ItemListDto,
  ItemQueryDto,
  MyItemDto,
  MyItemQueryDto,
  UpdateItemDto,
} from './item.dto'

const ITEMS_PATH = '/business/items'

export const itemApi = {
  list: (params: ItemQueryDto, signal?: AbortSignal) =>
    requestPage<ItemListDto>({ method: 'GET', url: ITEMS_PATH, params, signal }),
  // 用户身份由登录会话确定；仅发送状态和关键词，不发送用户 ID 或分页参数。
  mine: (params: MyItemQueryDto = {}, signal?: AbortSignal) =>
    request<MyItemDto[]>({ method: 'GET', url: '/business/users/me/items', params, signal }),
  mineDetail: (id: number, signal?: AbortSignal) =>
    request<MyItemDto>({ method: 'GET', url: `/business/users/me/items/${id}`, signal }),
  takeOff: (id: number) => request<void>({ method: 'POST', url: `${ITEMS_PATH}/${id}/take-off` }),
  relist: (id: number, data: UpdateItemDto) =>
    request<ItemDetailDto>({ method: 'POST', url: `${ITEMS_PATH}/${id}/relist`, data }),
  detail: (id: number, signal?: AbortSignal) =>
    request<ItemDetailDto>({ method: 'GET', url: `${ITEMS_PATH}/${id}`, signal }),
  categories: () => request<ItemCategoryDto[]>({ method: 'GET', url: '/business/categories' }),
  create: (data: CreateItemDto) =>
    request<ItemDetailDto>({ method: 'POST', url: ITEMS_PATH, data }),
  update: (id: number, data: UpdateItemDto) =>
    request<ItemDetailDto>({ method: 'PATCH', url: `${ITEMS_PATH}/${id}`, data }),
  uploadImage: (file: File, signal: AbortSignal, onProgress: (percent: number) => void) => {
    const data = new FormData()
    data.append('files', file)
    return request<ImageUploadDto>({
      method: 'POST',
      url: ITEMS_PATH,
      data,
      signal,
      // 由浏览器生成 multipart boundary，覆盖 HTTP 客户端的 JSON 默认值。
      headers: { 'Content-Type': undefined },
      onUploadProgress: ({ loaded, total }) => {
        if (total) onProgress(Math.min(99, Math.round((loaded / total) * 100)))
      },
    })
  },
}
