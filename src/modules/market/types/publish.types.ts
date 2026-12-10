import type { ProductCondition } from './market.types'

export interface PublishFormValues {
  title: string
  categoryId?: number
  condition?: ProductCondition
  price: number | undefined
  location: string
  description: string
}

export interface PublishImage {
  id: string
  file: File
  previewUrl: string
  url: string
  status: 'uploading' | 'done' | 'error'
  progress: number
  error?: string
}

export interface PublishCategory {
  value: number
  label: string
}

export interface PublishedItem {
  id: number
  title: string
  pendingReview: boolean
}
