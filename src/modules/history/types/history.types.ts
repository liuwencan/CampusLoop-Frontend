export interface HistoryRecord {
  id: number
  title: string
  condition: string
  price: number
  location: string
  image: string
  viewedAt: number | null
  status: 'on-sale' | 'sold' | 'unavailable'
  demo: boolean
}

export interface HistoryGroup {
  key: string
  label: string
  records: HistoryRecord[]
}
