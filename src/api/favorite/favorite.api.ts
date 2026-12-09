import { request } from '@/services/http/client'
import type { ItemDetailDto } from '@/api/item/item.dto'

export const favoriteApi = {
  list: () => request<ItemDetailDto[]>({ method: 'GET', url: '/business/users/me/favorites' }),
  add: (id: number) => request<void>({ method: 'POST', url: `/business/items/${id}/favorites` }),
  remove: (id: number) =>
    request<void>({ method: 'DELETE', url: `/business/items/${id}/favorites` }),
}
