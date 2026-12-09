const TOKEN_STORAGE_KEY = 'campusloop.access-token'

/** 只持久化令牌，不存密码；sessionStorage 随当前标签页会话结束而清除。 */
export const tokenStorage = {
  read(): string | null {
    try {
      return sessionStorage.getItem(TOKEN_STORAGE_KEY)
    } catch {
      return null
    }
  },
  write(token: string | null): void {
    try {
      if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token)
      else sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    } catch {
      // 浏览器禁止存储时维持内存会话，刷新后需重新登录。
    }
  },
}
