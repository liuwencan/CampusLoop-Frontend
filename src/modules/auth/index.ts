import { defineAsyncComponent } from 'vue'

export { authRoutes } from './routes'
export { useAuthStore } from './stores/auth.store'
export { verificationLabel } from './presentation/verification'
export const IdentityVerificationDialog = defineAsyncComponent(
  () => import('./components/IdentityVerificationDialog.vue'),
)
export type { VerificationStatus } from './types/auth.types'
