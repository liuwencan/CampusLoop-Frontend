import type { Router } from 'vue-router'
import { ROUTE_NAMES } from '@/shared/constants/routes'

/** 只接受当前路由表内的站内地址，防止登录后的开放重定向和认证页循环。 */
export function safeRedirect(value: unknown, router: Router): string {
  const hasControlCharacter =
    typeof value === 'string' && [...value].some((character) => character.charCodeAt(0) < 0x21)
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    hasControlCharacter
  ) {
    return '/market'
  }
  const resolved = router.resolve(value)
  const blockedNames = new Set<string | symbol | undefined | null>([
    ROUTE_NAMES.login,
    ROUTE_NAMES.register,
    ROUTE_NAMES.notFound,
  ])
  if (
    !resolved.matched.length ||
    resolved.matched.some((record) => record.redirect) ||
    blockedNames.has(resolved.name)
  ) {
    return '/market'
  }
  return resolved.fullPath
}
