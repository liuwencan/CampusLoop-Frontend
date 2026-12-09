/** 后端统一响应；注册、注销等无返回值的接口使用 ApiResponse<null>。 */
export interface ApiResponse<T> {
  success: boolean
  message: string | null
  errorCode: string | null
  data: T
}
