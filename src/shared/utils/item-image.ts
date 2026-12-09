/** 后端返回完整 URL；保留本地相对路径以支持前端示例资源。 */
export function itemImageUrl(url: string): string {
  const key = url
  if (/^https?:\/\//i.test(url)) return url
  const base = (import.meta.env.VITE_ITEM_IMAGE_BASE_URL || '').replace(/\/$/, '')
  if (!/^https?:\/\//i.test(base) && !/^\/(?!\/)/.test(base)) return ''
  if (!key || key.split('/').some((part) => part === '..' || part === '.')) return ''
  return `${base}/${key.split('/').map(encodeURIComponent).join('/')}`
}

const DEFAULT_MINIO_BASE_URL = 'http://119.29.203.49:9011'

/** 商品列表主图使用后端返回的完整 URL，兼容旧的相对路径。 */
export function mainItemImageUrl(url: string | null | undefined): string {
  if (!url || /^https?:\/\//i.test(url)) return url || ''
  const normalizedKey = url.trim().replace(/^\/+/, '')
  if (!normalizedKey || normalizedKey.split('/').some((part) => part === '..' || part === '.'))
    return ''
  const base = (import.meta.env.VITE_ITEM_IMAGE_BASE_URL || DEFAULT_MINIO_BASE_URL).replace(
    /\/+$/,
    '',
  )
  return `${base}/${normalizedKey.split('/').map(encodeURIComponent).join('/')}`
}
