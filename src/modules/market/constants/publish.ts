export const PUBLISH_LIMITS = {
  images: 12,
  imageBytes: 10 * 1024 * 1024,
  title: 120,
  condition: 30,
  description: 5000,
  location: 255,
} as const

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'
export const PUBLISH_CONDITIONS = [
  { value: '全新', label: '全新（未拆封或未使用）' },
  { value: '九九新', label: '九九新（几乎全新，无明显痕迹）' },
  { value: '九五新', label: '九五新（轻微使用痕迹，功能完好）' },
  { value: '九成新', label: '九成新（正常使用痕迹）' },
]

export const PUBLISH_RULES = {
  title: [
    { required: true, whitespace: true, message: '请填写商品标题' },
    { max: PUBLISH_LIMITS.title, message: `标题不能超过 ${PUBLISH_LIMITS.title} 字` },
  ],
  categoryId: [{ required: true, type: 'number' as const, message: '请选择商品分类' }],
  condition: [
    { required: true, whitespace: true, message: '请填写或选择商品成色' },
    { max: PUBLISH_LIMITS.condition, message: '商品成色不能超过 30 字' },
  ],
  price: [
    { required: true, type: 'number' as const, message: '请填写出售价格' },
    { type: 'number' as const, min: 0.01, message: '价格不能低于 0.01 元' },
  ],
  location: [
    { required: true, whitespace: true, message: '请填写校内面交地点' },
    { max: PUBLISH_LIMITS.location, message: '面交地点过长，请简要说明' },
  ],
  description: [
    { required: true, whitespace: true, message: '请填写商品详细描述' },
    { max: PUBLISH_LIMITS.description, message: '详细描述不能超过 5000 字' },
  ],
}
